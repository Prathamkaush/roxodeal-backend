import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ServiceUnavailableException,
  UnauthorizedException,
} from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { ApiErrors } from "../src/http-errors";

function fixture() {
  const logs: unknown[][] = [];
  let status: number | undefined, body: unknown;
  const filter = new ApiErrors();
  (filter as any).logger = { error: (...args: unknown[]) => logs.push(args) };
  const req = {
    method: "POST",
    route: { path: "/api/auth/login" },
    url: "/api/auth/login?token=secret-query",
    body: { password: "secret-password" },
    headers: { authorization: "Bearer secret-token" },
  };
  const res = {
    setHeader: () => {},
    status: (code: number) => {
      status = code;
      return res;
    },
    json: (value: unknown) => {
      body = value;
    },
  };
  return {
    filter,
    logs,
    result: () => ({ status, body }),
    host: {
      switchToHttp: () => ({ getRequest: () => req, getResponse: () => res }),
    } as any,
  };
}

test("unexpected login errors are logged without secrets and return the existing generic 500", () => {
  const f = fixture();
  const error = new Error(
    "postgresql://user:secret-db@host/database secret-password",
  );
  error.stack =
    "Error: secret-password\n    at login (/app/dist/auth.js:100:10)\nsecret-query";
  f.filter.catch(error, f.host);
  assert.deepEqual(f.result(), {
    status: 500,
    body: { statusCode: 500, message: "An unexpected server error occurred" },
  });
  const logged = JSON.stringify(f.logs);
  assert.ok(logged.includes("/api/auth/login"));
  assert.ok(logged.includes("/app/dist/auth.js:100:10"));
  for (const secret of [
    "secret-db",
    "secret-password",
    "secret-token",
    "secret-query",
  ])
    assert.ok(!logged.includes(secret));
});

test("database diagnostics include error codes and schema identifiers", () => {
  const f = fixture();
  f.filter.catch(
    new Prisma.PrismaClientKnownRequestError("sensitive query arguments", {
      code: "P2022",
      clientVersion: "6.12.0",
      meta: { modelName: "Seller", column: "Seller.profileImage" },
    }),
    f.host,
  );
  const logged = JSON.stringify(f.logs);
  assert.ok(logged.includes("P2022"));
  assert.ok(logged.includes("Seller.profileImage"));
  assert.ok(!logged.includes("sensitive query arguments"));
  assert.equal(f.result().status, 400);
});

test("dependency failures keep 503 and ordinary invalid credentials keep 401", () => {
  const f = fixture();
  f.filter.catch(
    new ServiceUnavailableException(
      "Authentication is temporarily unavailable",
    ),
    f.host,
  );
  assert.equal(f.result().status, 503);
  assert.equal(f.logs.length, 1);
  f.filter.catch(new UnauthorizedException("Invalid credentials"), f.host);
  assert.equal(f.result().status, 401);
  assert.equal(f.logs.length, 1);
});
