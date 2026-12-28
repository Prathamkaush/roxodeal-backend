import { test } from "node:test";
import assert from "node:assert/strict";
import { plainToInstance } from "class-transformer";
import { validate } from "class-validator";
import { WorkspaceService } from "../src/workspace";
import { ProductDto, SellerProfileDto } from "../src/dto";
import { AuthService } from "../src/auth";
import { retryDelivery } from "../src/delivery";

const seller = {
  id: "seller-user",
  role: "SELLER",
  sessionId: "test",
} as const;
test("product deletion preserves records and enforces seller ownership", async () => {
  const product = {
    id: "product",
    sellerId: "seller",
    active: true,
    deletedAt: null as Date | null,
  };
  const service = new WorkspaceService(
    {
      seller: {
        findUniqueOrThrow: async ({ where }: any) => ({
          id: where.userId === seller.id ? "seller" : "other",
        }),
      },
      product: {
        updateMany: async ({ where, data }: any) => {
          if (
            where.id !== product.id ||
            where.sellerId !== product.sellerId ||
            product.deletedAt
          )
            return { count: 0 };
          Object.assign(product, data);
          return { count: 1 };
        },
      },
      auditLog: { create: async () => ({}) },
    } as any,
    {} as any,
    {} as any,
    {} as any,
  );
  const dto = { action: "PRODUCT_DELETE", id: product.id, data: {} } as const;
  await assert.rejects(service.mutate({ ...seller, id: "other-user" }, dto));
  await assert.rejects(service.mutate({ ...seller, role: "BUYER" }, dto));
  assert.equal(product.active, true);
  await service.mutate(seller, dto);
  assert.equal(product.id, "product");
  assert.equal(product.active, false);
  assert.ok(product.deletedAt instanceof Date);
});

test("five/eight product images and seller photos pass validation; oversized galleries fail", async () => {
  for (const length of [5, 8, 9]) {
    const dto = plainToInstance(ProductDto, {
      name: "Sample product",
      description: "Product description",
      categoryId: "category",
      price: 100,
      moq: 1,
      unit: "piece",
      images: Array.from({ length }, (_, i) => `https://example.com/${i}.webp`),
    });
    assert.equal((await validate(dto)).length === 0, length <= 8);
  }
  const dto = plainToInstance(SellerProfileDto, {
    company: "Supplier",
    city: "Delhi",
    state: "Delhi",
    address: "Address",
    pincode: "110001",
    years: 5,
    categoryIds: [],
    profileImage: "https://example.com/logo.webp",
  });
  assert.equal((await validate(dto)).length, 0);
  dto.profileImage = null;
  assert.equal((await validate(dto)).length, 0);
});

test("temporary email delivery failures retry and permanent failures stop", async () => {
  let attempts = 0;
  const result = await retryDelivery(
    async () => {
      if (++attempts < 3)
        throw Object.assign(new Error("Temporary"), { responseCode: 451 });
      return "accepted";
    },
    async () => {},
  );
  assert.equal(result, "accepted");
  assert.equal(attempts, 3);
  attempts = 0;
  await assert.rejects(
    retryDelivery(
      async () => {
        attempts++;
        throw Object.assign(new Error("Authentication failed"), {
          responseCode: 535,
        });
      },
      async () => {},
    ),
  );
  assert.equal(attempts, 1);
  attempts = 0;
  await assert.rejects(
    retryDelivery(
      async () => {
        attempts++;
        throw Object.assign(new Error("Timeout"), { code: "ETIMEDOUT" });
      },
      async () => {},
    ),
  );
  assert.equal(attempts, 3);
});

test("failed verification sends remove the undelivered challenge", async () => {
  const previousHost = process.env.SMTP_HOST,
    previousFrom = process.env.SMTP_FROM;
  process.env.SMTP_HOST = "mail.example.com";
  process.env.SMTP_FROM = "verify@example.com";
  const deleted: string[] = [];
  const challenges = {
    count: async () => 0,
    findFirst: async () => null,
    create: async () => ({ id: "undelivered" }),
    delete: async ({ where }: any) => {
      deleted.push(where.id);
    },
  };
  const tx = {
    $queryRaw: async () => [],
    user: { findUnique: async () => ({ active: true, emailVerified: false }) },
    emailVerificationChallenge: challenges,
  };
  const service = new AuthService(
    {
      $transaction: (fn: any) => fn(tx),
      emailVerificationChallenge: challenges,
    } as any,
    {} as any,
    {
      email: async () => {
        throw new Error("Delivery failed");
      },
    } as any,
  );
  try {
    await assert.rejects(
      service.sendEmailVerification("buyer@example.com"),
      /Delivery failed/,
    );
    assert.deepEqual(deleted, ["undelivered"]);
  } finally {
    if (previousHost === undefined) delete process.env.SMTP_HOST;
    else process.env.SMTP_HOST = previousHost;
    if (previousFrom === undefined) delete process.env.SMTP_FROM;
    else process.env.SMTP_FROM = previousFrom;
  }
});
