import { DatabaseSync } from "node:sqlite";
import { build } from "esbuild";
import { readFileSync, readdirSync, mkdirSync } from "node:fs";
import assert from "node:assert/strict";
const sql = new DatabaseSync(":memory:");
for (const f of readdirSync("drizzle")
  .filter((f) => f.endsWith(".sql"))
  .sort())
  sql.exec(readFileSync("drizzle/" + f, "utf8"));
class Statement {
  constructor(q, p = []) {
    this.q = q;
    this.p = p;
  }
  bind(...p) {
    return new Statement(this.q, p);
  }
  async all() {
    const s = sql.prepare(this.q);
    return { results: s.all(...this.p), success: true, meta: {} };
  }
  async raw() {
    const s = sql.prepare(this.q);
    s.setReturnArrays(true);
    return s.all(...this.p);
  }
  async run() {
    const v = sql.prepare(this.q).run(...this.p);
    return { success: true, results: [], meta: { changes: Number(v.changes) } };
  }
}
globalThis.__qaDB = {
  prepare: (q) => new Statement(q),
  batch: async (ss) => {
    sql.exec("BEGIN");
    try {
      const results = [];
      for (const s of ss) results.push(await s.all());
      sql.exec("COMMIT");
      return results;
    } catch (e) {
      sql.exec("ROLLBACK");
      throw e;
    }
  },
};
mkdirSync(".sites-runtime/tests", { recursive: true });
await build({
  entryPoints: ["app/api/action/route.ts"],
  bundle: true,
  platform: "node",
  format: "esm",
  outfile: ".sites-runtime/tests/api.mjs",
  plugins: [
    {
      name: "qa-boundaries",
      setup(b) {
        b.onResolve({ filter: /chatgpt-auth$/ }, () => ({
          path: "auth",
          namespace: "qa",
        }));
        b.onResolve({ filter: /^cloudflare:workers$/ }, () => ({
          path: "env",
          namespace: "qa",
        }));
        b.onLoad({ filter: /.*/, namespace: "qa" }, (a) => ({
          contents:
            a.path === "auth"
              ? "export async function getChatGPTUser(){return globalThis.__qaIdentity||null}"
              : "export const env={DB:globalThis.__qaDB}",
          loader: "js",
        }));
      },
    },
  ],
});
const api = await import("../.sites-runtime/tests/api.mjs");
const origin = "https://qa.samppick.test";
let passed = 0;
async function check(name, fn) {
  await fn();
  passed++;
  console.log("PASS " + name);
}
async function post(body) {
  const r = await api.POST(
    new Request(origin + "/api/action", {
      method: "POST",
      headers: { Origin: origin, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
  );
  return { status: r.status, data: await r.json() };
}
const alice = {
    userId: "qa-alice",
    email: "alice@example.test",
    fullName: "Alice QA",
  },
  bob = { userId: "qa-bob", email: "bob@example.test", fullName: "Bob QA" },
  operator = {
    userId: "qa-operator",
    email: "operator@example.test",
    fullName: "Operator QA",
  };
let orderId;
const tomorrow = new Date(Date.now() + 864e5).toISOString().slice(0, 10);
const booking = {
  action: "book",
  requestKey: crypto.randomUUID(),
  service: "Terjadwal",
  date: tomorrow,
  slot: "08.00–10.00",
  address: "Alamat uji sintetis Kota Padang",
  notes: "Data pengujian, bukan penjemputan nyata",
  lat: -0.9471,
  lng: 100.4172,
  accuracy: 12,
  items: [
    { materialId: "pet", weight: 5 },
    { materialId: "cardboard", weight: 2 },
  ],
};
await check("anonymous read rejected", async () =>
  assert.equal((await api.GET()).status, 401),
);
globalThis.__qaIdentity = alice;
await check("verified identity must enroll before using protected operations", async () => {
  assert.equal((await (await api.GET()).json()).registrationRequired, true);
  assert.equal((await post(booking)).status, 403);
  assert.equal((await post({action:"register", name:" "})).status, 400);
});
await check("sign up creates a profile bound to verified identity", async () => {
  const r = await post({action:"register",name:"Alice",email:"other@example.test",role:"operator"});
  assert.equal(r.status, 200);
  assert.equal(r.data.user.email, alice.email);
  assert.equal(r.data.user.role, "customer");
});
await check("repeat registration keeps the original profile", async () => {
  const r = await post({action:"register",name:"Replacement"});
  assert.equal(r.data.user.name, "Alice");
});
await check("new account has no fabricated balance or orders", async () => {
  const s = await (await api.GET()).json();
  assert.equal(s.points, 0);
  assert.equal(s.balance, 0);
  assert.equal(s.orders.length, 0);
});
await check("booking requires completed contact", async () =>
  assert.equal((await post(booking)).status, 400),
);
await check("profile validation rejects invalid telephone", async () =>
  assert.equal(
    (
      await post({
        action: "profile",
        name: "Alice",
        phone: "abc",
        address: "Alamat pengujian sintetis",
      })
    ).status,
    400,
  ),
);
await check("profile persists", async () => {
  assert.equal(
    (
      await post({
        action: "profile",
        name: "Alice QA",
        phone: "080000000000",
        address: "Alamat pengujian sintetis Padang",
      })
    ).status,
    200,
  );
  assert.equal((await (await api.GET()).json()).user.name, "Alice QA");
});
await check("incomplete mission cannot be claimed", async () =>
  assert.equal(
    (await post({ action: "claim", missionId: "first" })).status,
    400,
  ),
);
await check("profile mission awarded once", async () => {
  assert.equal(
    (await post({ action: "claim", missionId: "profile" })).data.points,
    30,
  );
  assert.equal(
    (await post({ action: "claim", missionId: "profile" })).status,
    409,
  );
  assert.equal((await (await api.GET()).json()).points, 30);
});
await check("wrong quiz does not earn progress", async () =>
  assert.equal(
    (await post({ action: "quiz", answers: ["a", "a", "a"] })).status,
    400,
  ),
);
await check("quiz completion and reward persist", async () => {
  await post({ action: "quiz", answers: ["b", "c", "a"] });
  assert.equal(
    (await post({ action: "claim", missionId: "quiz" })).data.points,
    80,
  );
});
await check("booking rejects outside service area", async () =>
  assert.equal((await post({ ...booking, lat: -6.2, lng: 106.8 })).status, 400),
);
await check("booking rejects negative weight", async () =>
  assert.equal(
    (await post({ ...booking, items: [{ materialId: "pet", weight: -1 }] }))
      .status,
    400,
  ),
);
await check("booking rejects repeated materials", async () =>
  assert.equal(
    (
      await post({
        ...booking,
        items: [
          { materialId: "pet", weight: 1 },
          { materialId: "pet", weight: 2 },
        ],
      })
    ).status,
    400,
  ),
);
await check("booking saved with confirmed coordinates", async () => {
  const r = await post(booking);
  assert.equal(r.status, 200, JSON.stringify(r));
  assert.equal(r.data.orders.length, 1);
  orderId = r.data.orders[0].id;
  assert.equal(r.data.orders[0].lat, booking.lat);
  assert.equal(r.data.orders[0].events[0].status, "Diajukan");
});
await check("retry does not duplicate order", async () =>
  assert.equal((await post(booking)).data.orders.length, 1),
);
await check("customer cannot operate or mint settlement", async () =>
  assert.equal(
    (await post({ action: "operate", orderId, status: "Dikonfirmasi" })).status,
    403,
  ),
);
globalThis.__qaIdentity = bob;
await post({action:"register",name:"Bob QA"});
await check("second account sees no first-account data", async () => {
  const s = await (await api.GET()).json();
  assert.equal(s.orders.length, 0);
  assert.equal(s.points, 0);
  assert.equal(s.ledger.length, 0);
});
await check("another account cannot cancel first account order", async () =>
  assert.equal((await post({ action: "cancel", orderId })).status, 404),
);
globalThis.__qaIdentity = alice;
await check("reschedule future date persists", async () =>
  assert.equal(
    (await post({ action: "reschedule", orderId, date: tomorrow })).status,
    200,
  ),
);
globalThis.__qaIdentity = operator;
await post({action:"register",name:"Operator QA"});
sql.prepare("UPDATE users SET role='operator' WHERE id=?").run(operator.userId);
await check("operator sees queue", async () =>
  assert.equal((await (await api.GET()).json()).operatorQueue.length, 1),
);
await check("status cannot skip verification stages", async () =>
  assert.equal(
    (
      await post({
        action: "operate",
        orderId,
        status: "Selesai",
        items: booking.items,
      })
    ).status,
    400,
  ),
);
await check("operator transitions each stage", async () => {
  for (const status of ["Dikonfirmasi", "Menuju lokasi", "Penimbangan"])
    assert.equal(
      (await post({ action: "operate", orderId, status })).status,
      200,
    );
});
await check("weighing rejects unknown or repeated material set", async () =>
  assert.equal(
    (
      await post({
        action: "operate",
        orderId,
        status: "Selesai",
        items: [{ materialId: "metal", weight: 5 }],
      })
    ).status,
    400,
  ),
);
await check("verified weighing records actual material weights", async () => {
  const r = await post({
    action: "operate",
    orderId,
    status: "Selesai",
    items: booking.items,
  });
  assert.equal(r.status, 200, JSON.stringify(r));
  assert.equal(
    sql
      .prepare(
        "SELECT actual_weight FROM order_items WHERE order_id=? AND material_id=?",
      )
      .get(orderId, "pet").actual_weight,
    5,
  );
});
await check("settlement cannot repeat", async () => {
  assert.equal(
    (
      await post({
        action: "operate",
        orderId,
        status: "Selesai",
        items: booking.items,
      })
    ).status,
    400,
  );
  assert.equal(
    sql
      .prepare("SELECT count(*) AS n FROM wallet_ledger WHERE reference=?")
      .get("settlement:" + orderId).n,
    1,
  );
});
globalThis.__qaIdentity = alice;
await check(
  "correct net balance and points delivered to customer only",
  async () => {
    const s = await (await api.GET()).json();
    assert.equal(s.balance, 10500);
    assert.equal(s.points, 305);
    assert.equal(s.orders[0].actualWeight, 7);
    assert.equal(s.orders[0].events.length, 5);
  },
);
await check("verified pickup unlocks weight mission", async () => {
  const r = await post({ action: "claim", missionId: "five" });
  assert.equal(r.status, 200);
  assert.equal(r.data.points, 455);
});
await check("two verified kilos of cardboard unlock its quest only once", async () => {
  const r = await post({ action: "claim", missionId: "cardboard-cycle" });
  assert.equal(r.status, 200);
  assert.equal(r.data.points, 530);
  assert.equal((await post({ action: "claim", missionId: "cardboard-cycle" })).status, 409);
});
await check("two verified materials do not unlock the three-material quest", async () => {
  assert.equal((await post({ action: "claim", missionId: "variety" })).status, 400);
});
await check("verified third material across pickups unlocks variety quest", async () => {
  const items = [{ materialId: "metal", weight: 1 }];
  const created = await post({ ...booking, requestKey: crypto.randomUUID(), items });
  assert.equal(created.status, 200);
  const newOrder = created.data.orders.find(order => order.id !== orderId);
  assert.equal((await post({ action: "claim", missionId: "variety" })).status, 400);
  globalThis.__qaIdentity = operator;
  for (const status of ["Dikonfirmasi", "Menuju lokasi", "Penimbangan", "Selesai"]) {
    const update = await post({ action: "operate", orderId: newOrder.id, status, items });
    assert.equal(update.status, 200);
  }
  globalThis.__qaIdentity = alice;
  const reward = await post({ action: "claim", missionId: "variety" });
  assert.equal(reward.status, 200);
  assert.ok(reward.data.claims.some(claim => claim.missionId === "variety"));
});
await check("completed order cannot cancel", async () =>
  assert.equal((await post({ action: "cancel", orderId })).status, 400),
);
await check("rating only once on completed order", async () => {
  assert.equal(
    (await post({ action: "rate", orderId, rating: 5 })).status,
    200,
  );
  assert.equal(
    (await post({ action: "rate", orderId, rating: 1 })).status,
    400,
  );
});
await check("support ticket persists", async () => {
  const r = await post({
    action: "ticket",
    message: "Pesan sintetis untuk pengujian dukungan.",
  });
  assert.equal(r.status, 200);
  assert.equal(r.data.tickets.length, 1);
});
await check("cross-origin post rejected", async () => {
  const r = await api.POST(
    new Request(origin + "/api/action", {
      method: "POST",
      headers: {
        Origin: "https://other.test",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ action: "quiz", answers: ["b", "c", "a"] }),
    }),
  );
  assert.equal(r.status, 403);
});
console.log(
  `\n${passed} integration checks passed. All data isolated in memory; no production records created.`,
);
