import { Adapter, SessionAwareAdapter } from "../lib";
import { encode } from "../lib/contrib/yeast";
import expect = require("expect.js");
import { install, type InstalledClock } from "@sinonjs/fake-timers";

function createSessionAwareAdapter(maxDisconnectionDuration = 5000) {
  return new SessionAwareAdapter({
    server: {
      encoder: {
        encode(packet) {
          return packet;
        },
      },
      opts: {
        connectionStateRecovery: {
          maxDisconnectionDuration,
        },
      },
    },
  });
}

/**
 * Broadcasts an event to all clients (or to the given rooms) and returns its offset
 */
function broadcastEvent(
  adapter: SessionAwareAdapter,
  event: string,
  rooms: string[] = [],
): string {
  const data = [event];
  adapter.broadcast(
    { nsp: "/", type: 2, data },
    { rooms: new Set(rooms), except: new Set() },
  );
  return data[1];
}

describe("socket.io-adapter", () => {
  it("should add/remove sockets", () => {
    const adapter = new Adapter({ server: { encoder: null } });
    adapter.addAll("s1", new Set(["r1", "r2"]));
    adapter.addAll("s2", new Set(["r2", "r3"]));

    expect(adapter.rooms.has("r1")).to.be(true);
    expect(adapter.rooms.has("r2")).to.be(true);
    expect(adapter.rooms.has("r3")).to.be(true);
    expect(adapter.rooms.has("r4")).to.be(false);

    expect(adapter.sids.has("s1")).to.be(true);
    expect(adapter.sids.has("s2")).to.be(true);
    expect(adapter.sids.has("s3")).to.be(false);

    adapter.del("s1", "r1");
    expect(adapter.rooms.has("r1")).to.be(false);

    adapter.delAll("s2");
    expect(adapter.rooms.has("r2")).to.be(true);
    expect(adapter.rooms.has("r3")).to.be(false);

    expect(adapter.sids.has("s2")).to.be(false);
  });

  it("should return a list of sockets", async () => {
    const adapter = new Adapter({
      server: { encoder: null },
      sockets: new Map([
        ["s1", { id: "s1" }],
        ["s2", { id: "s2" }],
        ["s3", { id: "s3" }],
      ]),
    });
    adapter.addAll("s1", new Set(["r1", "r2"]));
    adapter.addAll("s2", new Set(["r2", "r3"]));
    adapter.addAll("s3", new Set(["r3"]));

    const sockets = await adapter.sockets(new Set());
    expect(sockets).to.be.a(Set);
    expect(sockets.size).to.be(3);
    expect((await adapter.sockets(new Set(["r2"]))).size).to.be(2);
    expect((await adapter.sockets(new Set(["r4"]))).size).to.be(0);
  });

  it("should return a list of rooms", () => {
    const adapter = new Adapter({ server: { encoder: null } });
    adapter.addAll("s1", new Set(["r1", "r2"]));
    adapter.addAll("s2", new Set(["r2", "r3"]));
    adapter.addAll("s3", new Set(["r3"]));

    const rooms = adapter.socketRooms("s2");
    expect(rooms).to.be.a(Set);
    expect(rooms.size).to.be(2);
    expect(adapter.socketRooms("s4")).to.be(undefined);
  });

  it("should exclude sockets in specific rooms when broadcasting", () => {
    let ids = [];
    function socket(id) {
      return [
        id,
        {
          id,
          client: {
            writeToEngine(payload, opts) {
              expect(payload).to.eql(["123"]);
              expect(opts.preEncoded).to.eql(true);
              ids.push(id);
            },
          },
        },
      ];
    }
    const nsp = {
      server: {
        encoder: {
          encode() {
            return ["123"];
          },
        },
      },
      // @ts-ignore
      sockets: new Map([socket("s1"), socket("s2"), socket("s3")]),
    };
    const adapter = new Adapter(nsp);
    adapter.addAll("s1", new Set(["r1"]));
    adapter.addAll("s2", new Set());
    adapter.addAll("s3", new Set(["r1"]));

    adapter.broadcast([], {
      rooms: new Set(),
      except: new Set(["r1"]),
    });
    expect(ids).to.eql(["s2"]);
  });

  it("should exclude sockets in specific rooms when broadcasting to rooms", () => {
    let ids = [];
    function socket(id) {
      return [
        id,
        {
          id,
          client: {
            writeToEngine(payload, opts) {
              expect(payload).to.be.a(Array);
              expect(payload[0]).to.be.a(Buffer);
              expect(opts.preEncoded).to.eql(true);
              expect(opts.wsPreEncoded).to.be(undefined);
              ids.push(id);
            },
          },
        },
      ];
    }
    const nsp = {
      server: {
        encoder: {
          encode() {
            return [Buffer.from([1, 2, 3])];
          },
        },
      },
      // @ts-ignore
      sockets: new Map([socket("s1"), socket("s2"), socket("s3")]),
    };
    const adapter = new Adapter(nsp);
    adapter.addAll("s1", new Set(["r1", "r2"]));
    adapter.addAll("s2", new Set(["r2"]));
    adapter.addAll("s3", new Set(["r1"]));

    adapter.broadcast([], {
      rooms: new Set(["r1"]),
      except: new Set(["r2"]),
    });
    expect(ids).to.eql(["s3"]);
  });

  it("should precompute the WebSocket frames when broadcasting", () => {
    function socket(id) {
      return [
        id,
        {
          id,
          client: {
            writeToEngine(payload, opts) {
              expect(payload).to.eql(["123"]);
              expect(opts.preEncoded).to.eql(true);
              expect(opts.wsPreEncodedFrame.length).to.eql(2);
              expect(opts.wsPreEncodedFrame[0]).to.eql(Buffer.from([129, 4]));
              expect(opts.wsPreEncodedFrame[1]).to.eql(
                Buffer.from([52, 49, 50, 51]),
              );
            },
          },
        },
      ];
    }
    const nsp = {
      server: {
        encoder: {
          encode() {
            return ["123"];
          },
        },
      },
      // @ts-ignore
      sockets: new Map([socket("s1"), socket("s2"), socket("s3")]),
    };
    const adapter = new Adapter(nsp);
    adapter.addAll("s1", new Set());
    adapter.addAll("s2", new Set());
    adapter.addAll("s3", new Set());

    adapter.broadcast([], {
      rooms: new Set(),
      except: new Set(),
    });
  });

  describe("utility methods", () => {
    let adapter;

    before(() => {
      adapter = new Adapter({
        server: { encoder: null },
        sockets: new Map([
          ["s1", { id: "s1" }],
          ["s2", { id: "s2" }],
          ["s3", { id: "s3" }],
        ]),
      });
    });

    describe("fetchSockets", () => {
      it("returns the matching socket instances", async () => {
        adapter.addAll("s1", new Set(["s1"]));
        adapter.addAll("s2", new Set(["s2"]));
        adapter.addAll("s3", new Set(["s3"]));
        const matchingSockets = await adapter.fetchSockets({
          rooms: new Set(),
        });
        expect(matchingSockets).to.be.an(Array);
        expect(matchingSockets.length).to.be(3);
      });

      it("returns the matching socket instances within room", async () => {
        adapter.addAll("s1", new Set(["r1", "r2"]));
        adapter.addAll("s2", new Set(["r1"]));
        adapter.addAll("s3", new Set(["r2"]));
        const matchingSockets = await adapter.fetchSockets({
          rooms: new Set(["r1"]),
          except: new Set(["r2"]),
        });
        expect(matchingSockets).to.be.an(Array);
        expect(matchingSockets.length).to.be(1);
        expect(matchingSockets[0].id).to.be("s2");
      });
    });
  });

  describe("excluded rooms", () => {
    // "s1" and "s2" are in the target room, "s2", "s3" and "s4" are in the excluded room
    function createAdapter(onPacket: (adapter: Adapter, id: string) => void) {
      const received: string[] = [];
      const sockets = new Map();
      const adapter = new Adapter({
        name: "/",
        server: { encoder: { encode: () => ["2"] } },
        sockets,
      });
      for (const id of ["s1", "s2", "s3", "s4", "s5"]) {
        sockets.set(id, {
          id,
          client: { writeToEngine: () => received.push(id) },
          notifyOutgoingListeners: () => onPacket(adapter, id),
        });
      }
      adapter.addAll("s1", new Set(["target"]));
      adapter.addAll("s2", new Set(["target", "excluded"]));
      adapter.addAll("s3", new Set(["excluded"]));
      adapter.addAll("s4", new Set(["excluded"]));
      adapter.addAll("s5", new Set(["other"]));

      const broadcast = (rooms: string[], except: string[]) => {
        received.length = 0;
        adapter.broadcast(
          { type: 2, data: [] },
          { rooms: new Set(rooms), except: new Set(except) },
        );
        return [...received];
      };
      return { adapter, broadcast };
    }

    it("should exclude the sockets of one or several rooms", () => {
      const { broadcast } = createAdapter(() => {});

      expect(broadcast(["target"], ["excluded"])).to.eql(["s1"]);
      expect(broadcast(["target"], ["unknown"])).to.eql(["s1", "s2"]);
      expect(broadcast([], ["excluded"])).to.eql(["s1", "s5"]);
      expect(broadcast([], ["excluded", "other"])).to.eql(["s1"]);
      expect(broadcast([], ["excluded", "other", "target"])).to.eql([]);
    });

    it("should still exclude a socket which leaves the excluded room during the broadcast", () => {
      for (const except of [["excluded"], ["excluded", "other"]]) {
        const { broadcast } = createAdapter((adapter, id) => {
          if (id === "s1") {
            adapter.del("s2", "excluded");
            adapter.del("s3", "excluded");
            adapter.addAll("s3", new Set(["target"]));
            adapter.delAll("s4");
            adapter.addAll("s4", new Set(["target"]));
          }
        });

        expect(broadcast(["target"], except)).to.eql(["s1"]);
        // the updated rooms are used for the next broadcast
        expect(broadcast(["target"], except)).to.eql(["s1", "s2", "s3", "s4"]);
      }
    });

    it("should not exclude a socket which joins the excluded room during the broadcast", () => {
      const { broadcast } = createAdapter((adapter, id) => {
        if (id === "s1") {
          adapter.addAll("s5", new Set(["excluded"]));
        }
      });

      expect(broadcast([], ["excluded"])).to.eql(["s1", "s5"]);
      expect(broadcast([], ["excluded"])).to.eql(["s1"]);
    });

    it("should handle a broadcast which is triggered by another broadcast", () => {
      let nested = false;
      const { broadcast } = createAdapter((adapter, id) => {
        if (id === "s1" && !nested) {
          nested = true;
          try {
            adapter.broadcast(
              { type: 2, data: [] },
              { rooms: new Set(["other"]), except: new Set(["excluded"]) },
            );
          } catch (e) {}
        } else if (id === "s5") {
          adapter.del("s2", "excluded");
          throw new Error("error in a listener");
        }
      });

      expect(broadcast(["target"], ["excluded"])).to.eql(["s1"]);
      expect(broadcast(["target"], ["excluded"])).to.eql(["s1", "s2"]);
    });
  });

  describe("events", () => {
    it("should emit a 'create-room' event", (done) => {
      const adapter = new Adapter({ server: { encoder: null } });
      adapter.on("create-room", (room) => {
        expect(room).to.eql("r1");
        done();
      });
      adapter.addAll("s1", new Set(["r1"]));
    });

    it("should not emit a 'create-room' event if the room already exists", (done) => {
      const adapter = new Adapter({ server: { encoder: null } });
      adapter.addAll("s1", new Set(["r1"]));
      adapter.on("create-room", (room) => {
        done(new Error("should not happen"));
      });
      adapter.addAll("s2", new Set(["r1"]));
      done();
    });

    it("should emit a 'join-room' event", (done) => {
      const adapter = new Adapter({ server: { encoder: null } });
      adapter.on("join-room", (room, sid) => {
        expect(room).to.eql("r1");
        expect(sid).to.eql("s1");
        done();
      });
      adapter.addAll("s1", new Set(["r1"]));
    });

    it("should not emit a 'join-room' event if the sid is already in the room", (done) => {
      const adapter = new Adapter({ server: { encoder: null } });
      adapter.addAll("s1", new Set(["r1", "r2"]));
      adapter.on("join-room", () => {
        done(new Error("should not happen"));
      });
      adapter.addAll("s1", new Set(["r1"]));
      done();
    });

    it("should emit a 'leave-room' event with del method", (done) => {
      const adapter = new Adapter({ server: { encoder: null } });
      adapter.on("leave-room", (room, sid) => {
        expect(room).to.eql("r1");
        expect(sid).to.eql("s1");
        done();
      });
      adapter.addAll("s1", new Set(["r1"]));
      adapter.del("s1", "r1");
    });

    it("should not throw when calling del twice", (done) => {
      const adapter = new Adapter({ server: { encoder: null } });
      adapter.on("leave-room", (room, sid) => {
        adapter.del("s1", "r1");
        process.nextTick(done);
      });
      adapter.addAll("s1", new Set(["r1"]));
      adapter.del("s1", "r1");
    });

    it("should emit a 'leave-room' event with delAll method", (done) => {
      const adapter = new Adapter({ server: { encoder: null } });
      adapter.on("leave-room", (room, sid) => {
        expect(room).to.eql("r1");
        expect(sid).to.eql("s1");
        done();
      });
      adapter.addAll("s1", new Set(["r1"]));
      adapter.delAll("s1");
    });

    it("should emit a 'delete-room' event", (done) => {
      const adapter = new Adapter({ server: { encoder: null } });
      adapter.on("delete-room", (room) => {
        expect(room).to.eql("r1");
        done();
      });
      adapter.addAll("s1", new Set(["r1"]));
      adapter.delAll("s1");
    });

    it("should not emit a 'delete-room' event if there is another sid in the room", (done) => {
      const adapter = new Adapter({ server: { encoder: null } });
      adapter.on("delete-room", (room) => {
        done(new Error("should not happen"));
      });
      adapter.addAll("s1", new Set(["r1"]));
      adapter.addAll("s2", new Set(["r1", "r2"]));
      adapter.delAll("s1");
      done();
    });
  });

  describe("connection state recovery", () => {
    it("should persist and restore session", async () => {
      const adapter = new SessionAwareAdapter({
        server: {
          encoder: {
            encode(packet) {
              return packet;
            },
          },
          opts: {
            connectionStateRecovery: {
              maxDisconnectionDuration: 5000,
            },
          },
        },
      });

      adapter.persistSession({
        sid: "abc",
        pid: "def",
        data: "ghi",
        rooms: ["r1", "r2"],
      });

      const packetData = ["hello"];

      adapter.broadcast(
        {
          nsp: "/",
          type: 2,
          data: packetData,
        },
        {
          rooms: new Set(),
          except: new Set(),
        },
      );

      const offset = packetData[1];
      const session = await adapter.restoreSession("def", offset);

      expect(session).to.not.be(null);
      expect(session.sid).to.eql("abc");
      expect(session.pid).to.eql("def");
      expect(session.missedPackets).to.eql([]);
    });

    it("should restore missed packets", async () => {
      const adapter = new SessionAwareAdapter({
        server: {
          encoder: {
            encode(packet) {
              return packet;
            },
          },
          opts: {
            connectionStateRecovery: {
              maxDisconnectionDuration: 5000,
            },
          },
        },
      });

      adapter.persistSession({
        sid: "abc",
        pid: "def",
        data: "ghi",
        rooms: ["r1", "r2"],
      });

      const packetData = ["hello"];

      adapter.broadcast(
        {
          nsp: "/",
          type: 2,
          data: packetData,
        },
        {
          rooms: new Set(),
          except: new Set(),
        },
      );

      adapter.broadcast(
        {
          nsp: "/",
          type: 2,
          data: ["all"],
        },
        {
          rooms: new Set(),
          except: new Set(),
        },
      );

      adapter.broadcast(
        {
          nsp: "/",
          type: 2,
          data: ["room"],
        },
        {
          rooms: new Set(["r1"]),
        },
      );

      adapter.broadcast(
        {
          nsp: "/",
          type: 2,
          data: ["other room"],
        },
        {
          rooms: new Set(["r3"]),
          except: new Set(["r4"]),
        },
      );

      adapter.broadcast(
        {
          nsp: "/",
          type: 2,
          data: ["except"],
        },
        {
          rooms: new Set(),
          except: new Set(["r2"]),
        },
      );

      adapter.broadcast(
        {
          nsp: "/",
          type: 2,
          data: ["no except"],
        },
        {
          rooms: new Set(),
          except: new Set(["r3"]),
        },
      );

      adapter.broadcast(
        {
          nsp: "/",
          type: 2,
          data: ["with ack"],
          id: 0,
        },
        {
          rooms: new Set(),
          except: new Set(),
        },
      );

      adapter.broadcast(
        {
          nsp: "/",
          type: 3,
          data: ["ack type"],
        },
        {
          rooms: new Set(),
          except: new Set(),
        },
      );

      adapter.broadcast(
        {
          nsp: "/",
          type: 2,
          data: ["volatile"],
        },
        {
          rooms: new Set(),
          except: new Set(),
          flags: {
            volatile: true,
          },
        },
      );

      const offset = packetData[1];
      const session = await adapter.restoreSession("def", offset);

      expect(session).to.not.be(null);
      expect(session.sid).to.eql("abc");
      expect(session.pid).to.eql("def");

      expect(session.missedPackets.length).to.eql(3);
      expect(session.missedPackets[0].length).to.eql(2);
      expect(session.missedPackets[0][0]).to.eql("all");
      expect(session.missedPackets[1][0]).to.eql("room");
      expect(session.missedPackets[2][0]).to.eql("no except");
    });

    it("should restore several sessions with the same offset or with different offsets", async () => {
      const adapter = createSessionAwareAdapter();

      const offsets = [];
      for (let i = 0; i < 5; i++) {
        offsets.push(broadcastEvent(adapter, "event" + i));
      }

      const restore = async (offset: string) => {
        adapter.persistSession({
          sid: "abc",
          pid: "def",
          data: "ghi",
          rooms: ["r1"],
        });
        const session = await adapter.restoreSession("def", offset);
        return session && session.missedPackets.map((data) => data[0]);
      };

      expect(await restore(offsets[2])).to.eql(["event3", "event4"]);
      expect(await restore(offsets[2])).to.eql(["event3", "event4"]);
      expect(await restore(offsets[4])).to.eql([]);
      expect(await restore(offsets[0])).to.eql([
        "event1",
        "event2",
        "event3",
        "event4",
      ]);
      expect(await restore("unknown")).to.be(null);
      expect(await restore(offsets[3])).to.eql(["event4"]);

      broadcastEvent(adapter, "event5");
      expect(await restore(offsets[3])).to.eql(["event4", "event5"]);
    });

    it("should only restore the packets of the rooms of each session", async () => {
      const adapter = createSessionAwareAdapter();
      const offset = broadcastEvent(adapter, "event1");
      broadcastEvent(adapter, "event2", ["r1"]);
      broadcastEvent(adapter, "event3", ["r2"]);

      const restore = async (id: string, room: string) => {
        adapter.persistSession({
          sid: "s" + id,
          pid: "p" + id,
          data: "ghi",
          rooms: [room],
        });
        const session = await adapter.restoreSession("p" + id, offset);
        return session.missedPackets.map((data) => data[0]);
      };

      expect(await restore("1", "r1")).to.eql(["event2"]);
      expect(await restore("2", "r2")).to.eql(["event3"]);
      expect(await restore("3", "r3")).to.eql([]);
    });

    it("should restore a session after the oldest packets have been removed", async () => {
      const clock = install();
      try {
        const adapter = createSessionAwareAdapter(55_000);
        // do not keep the packets longer than the sessions
        adapter.nsp.server.engine = {
          opts: { pingInterval: 0, pingTimeout: 0 },
        };

        const offset1 = broadcastEvent(adapter, "event1");
        clock.tick(10_000);
        const offset2 = broadcastEvent(adapter, "event2");

        adapter.persistSession({
          sid: "abc",
          pid: "def",
          data: "ghi",
          rooms: ["r1"],
        });
        expect(
          (await adapter.restoreSession("def", offset2)).missedPackets,
        ).to.eql([]);

        // the first packet is removed
        clock.tick(50_000);

        expect(
          (await adapter.restoreSession("def", offset2)).missedPackets,
        ).to.eql([]);

        const offset3 = broadcastEvent(adapter, "event3");
        expect(
          (await adapter.restoreSession("def", offset2)).missedPackets,
        ).to.eql([["event3", offset3]]);
        expect(
          (await adapter.restoreSession("def", offset1)).missedPackets,
        ).to.eql([
          ["event2", offset2],
          ["event3", offset3],
        ]);
      } finally {
        clock.uninstall();
      }
    });

    it("should fail to restore an unknown session", async () => {
      const adapter = new SessionAwareAdapter({
        server: {
          encoder: {
            encode(packet) {
              return packet;
            },
          },
          opts: {
            connectionStateRecovery: {
              maxDisconnectionDuration: 5000,
            },
          },
        },
      });

      const session = await adapter.restoreSession("abc", "def");

      expect(session).to.be(null);
    });

    it("should fail to restore a known session with an unknown offset", async () => {
      const adapter = new SessionAwareAdapter({
        server: {
          encoder: {
            encode(packet) {
              return packet;
            },
          },
          opts: {
            connectionStateRecovery: {
              maxDisconnectionDuration: 5000,
            },
          },
        },
      });

      adapter.persistSession({
        sid: "abc",
        pid: "def",
        data: "ghi",
        rooms: ["r1", "r2"],
      });

      const session = await adapter.restoreSession("abc", "def");

      expect(session).to.be(null);
    });

    describe("cleanup timer", () => {
      let clock: InstalledClock;
      let adapter: SessionAwareAdapter;

      const persistSession = (pid: string) =>
        adapter.persistSession({ sid: "abc", pid, data: "ghi", rooms: ["r1"] });

      const broadcast = () =>
        adapter.broadcast(
          { nsp: "/", type: 2, data: ["hello"] },
          { rooms: new Set(), except: new Set() },
        );

      const storedItems = () => [
        adapter["sessions"].size,
        adapter["packets"].length,
      ];

      beforeEach(() => {
        clock = install();
        adapter = new SessionAwareAdapter({
          server: {
            encoder: {
              encode(packet) {
                return packet;
              },
            },
            opts: {
              connectionStateRecovery: {
                maxDisconnectionDuration: 5000,
              },
            },
          },
        });
      });

      afterEach(() => clock.uninstall());

      it("should only run while there is something to clean up", () => {
        expect(clock.countTimers()).to.be(0);

        persistSession("def");
        broadcast();
        expect(clock.countTimers()).to.be(1);

        clock.tick(60_000);
        expect(storedItems()).to.eql([0, 0]);
        expect(clock.countTimers()).to.be(0);
      });

      it("should keep running until everything has expired", () => {
        persistSession("def");
        clock.tick(58_000);
        broadcast();

        clock.tick(2_000);
        expect(storedItems()).to.eql([0, 1]);
        expect(clock.countTimers()).to.be(1);

        clock.tick(60_000);
        expect(storedItems()).to.eql([0, 0]);
        expect(clock.countTimers()).to.be(0);
      });

      it("should be stopped when the adapter is closed", () => {
        persistSession("def");
        broadcast();

        adapter.close();
        expect(clock.countTimers()).to.be(0);
      });

      it("should be started again when the adapter is reused after having been closed", () => {
        persistSession("def");
        broadcast();
        adapter.close();

        persistSession("jkl");
        expect(storedItems()).to.eql([2, 1]);
        expect(clock.countTimers()).to.be(1);

        clock.tick(60_000);
        expect(storedItems()).to.eql([0, 0]);
        expect(clock.countTimers()).to.be(0);
      });
    });

    describe("with purged packets", () => {
      const MINUTE = 60 * 1000;

      let clock;

      beforeEach(() => {
        clock = install({
          now: Date.now(),
          toFake: ["Date", "setInterval", "clearInterval"],
        });
      });

      afterEach(() => {
        clock.uninstall();
      });

      function createAdapter() {
        return new SessionAwareAdapter({
          server: {
            encoder: {
              encode(packet) {
                return packet;
              },
            },
            engine: {
              opts: {
                pingInterval: 25_000,
                pingTimeout: 20_000,
              },
            },
            opts: {
              connectionStateRecovery: {
                maxDisconnectionDuration: 2 * MINUTE,
              },
            },
          },
        });
      }

      function broadcast(adapter, event: string, rooms: string[] = []) {
        const data = [event];
        adapter.broadcast(
          { nsp: "/", type: 2, data },
          { rooms: new Set(rooms), except: new Set() },
        );
        return data[1]; // the offset
      }

      function persistSession(adapter) {
        adapter.persistSession({
          sid: "abc",
          pid: "def",
          data: "ghi",
          rooms: ["r1"],
        });
      }

      it("should restore a session whose last packet was purged", async () => {
        const adapter = createAdapter();
        const offset = broadcast(adapter, "hello");

        clock.tick(10 * MINUTE);
        persistSession(adapter);
        clock.tick(MINUTE);

        const session = await adapter.restoreSession("def", offset);

        expect(session).to.not.be(null);
        expect(session.sid).to.eql("abc");
        expect(session.missedPackets).to.eql([]);
      });

      it("should restore the missed packets when the last packet was purged", async () => {
        const adapter = createAdapter();
        const offset = broadcast(adapter, "hello");
        broadcast(adapter, "purged", ["r2"]);

        clock.tick(10 * MINUTE);
        broadcast(adapter, "undetected"); // the connection is dead, but the server does not know it yet
        clock.tick(45 * 1000);
        persistSession(adapter);
        broadcast(adapter, "missed", ["r1"]);
        broadcast(adapter, "other room", ["r2"]);
        clock.tick(2 * MINUTE);

        const session = await adapter.restoreSession("def", offset);

        expect(session).to.not.be(null);
        expect(session.missedPackets.map(([event]) => event)).to.eql([
          "undetected",
          "missed",
        ]);
      });

      it("should not restore an expired session", async () => {
        const adapter = createAdapter();
        const offset = broadcast(adapter, "hello");

        clock.tick(10 * MINUTE);
        persistSession(adapter);
        clock.tick(2 * MINUTE + 1);

        expect(await adapter.restoreSession("def", offset)).to.be(null);
      });

      it("should not restore a session with an unknown offset", async () => {
        const adapter = createAdapter();
        const beforeCreation = encode(Date.now() - 1);
        broadcast(adapter, "hello");

        clock.tick(10 * MINUTE);
        persistSession(adapter);
        const notPurged = encode(Date.now());

        for (const offset of [
          "",
          "hello",
          "welcome",
          "not an offset",
          beforeCreation,
          notPurged,
        ]) {
          expect(await adapter.restoreSession("def", offset)).to.be(null);
        }
      });
    });

    it("should still restore a session after the client received a volatile packet", async () => {
      const adapter = new SessionAwareAdapter({
        server: {
          encoder: {
            encode(packet) {
              return packet;
            },
          },
          opts: {
            connectionStateRecovery: {
              maxDisconnectionDuration: 5000,
            },
          },
        },
      });

      adapter.persistSession({
        sid: "abc",
        pid: "def",
        data: "ghi",
        rooms: ["r1"],
      });

      const packetData = ["hello"];

      adapter.broadcast(
        {
          nsp: "/",
          type: 2,
          data: packetData,
        },
        {
          rooms: new Set(),
          except: new Set(),
        },
      );

      const volatileData = ["status", "connected"];

      adapter.broadcast(
        {
          nsp: "/",
          type: 2,
          data: volatileData,
        },
        {
          rooms: new Set(),
          except: new Set(),
          flags: {
            volatile: true,
          },
        },
      );

      // the adapter appends its own offset at the end of the data array, so the client stores
      // that offset instead of the last argument of the event itself
      const session = await adapter.restoreSession("def", volatileData[2]);

      expect(session).to.not.be(null);
      expect(session.missedPackets.length).to.eql(0);
    });
  });
});
