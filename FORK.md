# About this fork

The `monkeymed/main` branch is [socketio/socket.io](https://github.com/socketio/socket.io) at commit `14be6b22`, plus our own changes and the open upstream pull requests listed below. Nothing is published to npm, the packages are on GitHub Packages (see [Packages](#packages)).

There is one commit per change. The commits taken from upstream keep their author and have an `Upstream-PR` line, and a `Fork-Note` line if the behavior was modified.

## Our own changes

Submitted upstream in [5722](https://github.com/socketio/socket.io/pull/5722), [5723](https://github.com/socketio/socket.io/pull/5723) and [5724](https://github.com/socketio/socket.io/pull/5724):

- fixes of the reconnection (`open()` between two attempts, connection closed before the handshake), of packets which were sent twice with the `retries` option, and of `tryAllTransports` with `rememberUpgrade`
- faster cleanup of buffered acks upon disconnection, faster session recovery with the in-memory adapter, faster mixed payloads with Engine.IO v3 clients
- broadcasts do not copy big excluded rooms anymore (`io.to("a").except("b")`)
- a client can leave and immediately join a namespace again
- with `perMessageDeflate: { serverNoContextTakeover: true }`, a broadcast is compressed only once, and not once per client

## Upstream pull requests

### Server, adapters and parsers

- [5672](https://github.com/socketio/socket.io/pull/5672) (engine.io-parser) handle empty binary packets and zero-length chunks in decoder stream
- [5706](https://github.com/socketio/socket.io/pull/5706) (eio-parser) copy fragmented WebTransport payloads by chunk
- [5697](https://github.com/socketio/socket.io/pull/5697) (sio-parser) reject malformed payloads in connect and disconnect packets
- [5686](https://github.com/socketio/socket.io/pull/5686) (parser) reject empty packets and non-digit attachment counts
- [5712](https://github.com/socketio/socket.io/pull/5712) (sio-parser) pass the property key to toJSON for binary packets
- [5653](https://github.com/socketio/socket.io/pull/5653) (adapter) do not retain unused namespaces with connection state recovery
- [5704](https://github.com/socketio/socket.io/pull/5704) (adapter) restore the session when the last packet has been purged
- [5539](https://github.com/socketio/socket.io/pull/5539) (adapter) do not let volatile packets break connection state recovery
- [5705](https://github.com/socketio/socket.io/pull/5705) (adapter) skip unnecessary exclusion checks during session recovery
- [5699](https://github.com/socketio/socket.io/pull/5699) (adapter) ignore the heartbeats of the adapters of other namespaces
- [5693](https://github.com/socketio/socket.io/pull/5693) (adapter) do not add an empty recovery offset to events
- [5710](https://github.com/socketio/socket.io/pull/5710) (cluster-adapter) release closed namespaces and ignore late acknowledgements
- [5637](https://github.com/socketio/socket.io/pull/5637) (cluster-engine) publish a Buffer to Redis from the primary
- [5601](https://github.com/socketio/socket.io/pull/5601) (postgres-emitter) include the namespace in published messages
- [5647](https://github.com/socketio/socket.io/pull/5647) (postgres-emitter) keep the options of the emitter in of()
- [5648](https://github.com/socketio/socket.io/pull/5648) (redis-streams-emitter) add the leading slash to the namespace
- [5689](https://github.com/socketio/socket.io/pull/5689) (redis-streams-emitter) publish to the stream of the namespace when the adapter uses several streams
- [5694](https://github.com/socketio/socket.io/pull/5694) (eio) keep the ping timeout after a transport upgrade
- [5696](https://github.com/socketio/socket.io/pull/5696) (engine.io) clamp the ping and upgrade timers to the maximum setTimeout delay
- [5707](https://github.com/socketio/socket.io/pull/5707) (eio) honor the compress flag with the WebSocket transport
- [5702](https://github.com/socketio/socket.io/pull/5702) (eio) send one header line per value in the WebSocket handshake
- [5714](https://github.com/socketio/socket.io/pull/5714) (eio) do not crash when a WebSocket upgrade is aborted with uWebSockets.js
- [5719](https://github.com/socketio/socket.io/pull/5719) (sio) disconnect a socket only once when a listener closes the room
- [5683](https://github.com/socketio/socket.io/pull/5683) (sio) expect a single server when broadcasting locally with acknowledgement
- [5709](https://github.com/socketio/socket.io/pull/5709) (sio) report an error when the servers cannot be counted
- [5682](https://github.com/socketio/socket.io/pull/5682) (socket.io) do not leak the connection state recovery offset to other child namespaces
- [5659](https://github.com/socketio/socket.io/pull/5659) (sio) call the io.of() callback for a namespace created from a dynamic parent
- [5588](https://github.com/socketio/socket.io/pull/5588) don't release child namespace while a socket is still in middleware
- [5687](https://github.com/socketio/socket.io/pull/5687) (sio) compress broadcasts with uWebSockets.js
- [5603](https://github.com/socketio/socket.io/pull/5603) (sio) compress each client file only once

### Client

- [5676](https://github.com/socketio/socket.io/pull/5676) (component-emitter) call once listeners only once during nested emits
- [5708](https://github.com/socketio/socket.io/pull/5708) (component-emitter) support symbol event names
- [5691](https://github.com/socketio/socket.io/pull/5691) (eio-client) emit an error when the WebSocket constructor throws
- [5685](https://github.com/socketio/socket.io/pull/5685) (eio-client) handle response body read errors in the fetch transport
- [5679](https://github.com/socketio/socket.io/pull/5679) (eio-client) don't treat brackets in the path or query as an IPv6 host
- [5598](https://github.com/socketio/socket.io/pull/5598) (eio-client) do not write the URI into the caller's options
- [5651](https://github.com/socketio/socket.io/pull/5651) (eio-client) resume polling when an upgrade probe fails during pause
- [5611](https://github.com/socketio/socket.io/pull/5611) (eio-client) honor the requestTimeout option in Node.js and with fetch()
- [5688](https://github.com/socketio/socket.io/pull/5688) (sio-client) keep reconnecting after socket.connect() is called in a "disconnect" handler
- [5700](https://github.com/socketio/socket.io/pull/5700) (sio-client) allow to enable the reconnection again after disabling it
- [5624](https://github.com/socketio/socket.io/pull/5624) (sio-client) accept 0 for reconnectionAttempts, reconnectionDelay and reconnectionDelayMax
- [5584](https://github.com/socketio/socket.io/pull/5584) (sio-client) do not treat the ack as an error when retries is used without ackTimeout
- [5701](https://github.com/socketio/socket.io/pull/5701) (sio-client) avoid sending a packet twice during connection state recovery
- [5711](https://github.com/socketio/socket.io/pull/5711) (sio-client) clear emit flags before notifying outgoing listeners
- [5621](https://github.com/socketio/socket.io/pull/5621) (sio-client) discard a volatile packet when the namespace is not connected
- [5622](https://github.com/socketio/socket.io/pull/5622) (sio-client) remove the ack handler of a discarded volatile packet
- [5645](https://github.com/socketio/socket.io/pull/5645) (socket.io-client) drop buffered packets for timed-out events
- [5626](https://github.com/socketio/socket.io/pull/5626) (sio-client) default to https for a URL with no scheme in Node.js and React Native
- [5627](https://github.com/socketio/socket.io/pull/5627) (sio-client/types) fix the return type of emitWithAck() with the timeout() flag
- [5656](https://github.com/socketio/socket.io/pull/5656) (sio-client) keep the named exports in the CommonJS build
- [5667](https://github.com/socketio/socket.io/pull/5667) (sio-client) import debug build of engine.io-client in esm-debug build
- [5577](https://github.com/socketio/socket.io/pull/5577) (sio-client) export acknowledgement decorator for declaration emit

### Tests and documentation

- [5703](https://github.com/socketio/socket.io/pull/5703) (eio) renew the expired SSL certs
- [5663](https://github.com/socketio/socket.io/pull/5663) (sio) fix flaky tests
- [5665](https://github.com/socketio/socket.io/pull/5665) (sio) close client when namespace middleware never calls next
- [5652](https://github.com/socketio/socket.io/pull/5652) (sio) add tests for acks upon client disconnection
- [5569](https://github.com/socketio/socket.io/pull/5569) (sio-client) cover retry queue reconnection and exhaustion
- [5674](https://github.com/socketio/socket.io/pull/5674) (engine.io) attach the server in the HTTP setup examples
- [5668](https://github.com/socketio/socket.io/pull/5668) remove dead Slack badges from package READMEs
- [5649](https://github.com/socketio/socket.io/pull/5649) (postgres-emitter) fix the link to the pg Pool docs

### Modified in this fork

- [5539](https://github.com/socketio/socket.io/pull/5539): volatile packets are not stored; they carry the offset of the last stored packet instead
- [5577](https://github.com/socketio/socket.io/pull/5577): only the export
- [5588](https://github.com/socketio/socket.io/pull/5588): the sockets that are still being created are counted too
- [5603](https://github.com/socketio/socket.io/pull/5603): the headers are sent synchronously, as before
- [5611](https://github.com/socketio/socket.io/pull/5611): cookies are still sent for same-origin requests with `fetch()`, and the timer respects `autoUnref`
- [5622](https://github.com/socketio/socket.io/pull/5622): with a timeout, the ack handler is still called once the delay has elapsed
- [5627](https://github.com/socketio/socket.io/pull/5627): an ack whose argument is a subclass of `Error` keeps its type
- [5651](https://github.com/socketio/socket.io/pull/5651): the new test does not depend on the order of the requests anymore
- [5686](https://github.com/socketio/socket.io/pull/5686): the check for whitespace in the attachment count was left out
- [5687](https://github.com/socketio/socket.io/pull/5687): `io.compress(false)` is respected, and the engine may not be attached yet
- [5696](https://github.com/socketio/socket.io/pull/5696): the new test is skipped with the v3 client, whose own timers overflow
- [5703](https://github.com/socketio/socket.io/pull/5703): `client.pfx` was generated again from the certificates
- [5704](https://github.com/socketio/socket.io/pull/5704): combined with our faster offset search
- [5709](https://github.com/socketio/socket.io/pull/5709): the pending acks are also removed

## Behavior changes to know about

- `reconnectionAttempts: 0`, `reconnectionDelay: 0` and `reconnectionDelayMax: 0` are now respected by the client. In particular, `reconnectionAttempts: 0` means no reconnection instead of an unlimited number of attempts ([5624](https://github.com/socketio/socket.io/pull/5624)).
- A volatile packet is dropped while the namespace is not connected yet, instead of being buffered ([5621](https://github.com/socketio/socket.io/pull/5621)).
- An event which has timed out is not sent anymore, even if it was already waiting in the buffer of the transport ([5645](https://github.com/socketio/socket.io/pull/5645)).
- With connection state recovery and the in-memory adapter, a packet may be kept longer in memory, because the last packet received by a disconnected client must still be found ([5704](https://github.com/socketio/socket.io/pull/5704)).
- With connection state recovery, volatile events also get the offset as an additional last argument, like the other events ([5539](https://github.com/socketio/socket.io/pull/5539)).
- A URL without a scheme defaults to `https` in Node.js and React Native ([5626](https://github.com/socketio/socket.io/pull/5626)).
- The parser rejects more kinds of malformed packets ([5686](https://github.com/socketio/socket.io/pull/5686), [5697](https://github.com/socketio/socket.io/pull/5697)).

## Upstream pull requests which are not included

- Would change the behavior in a way we do not want:
  - [5541](https://github.com/socketio/socket.io/pull/5541): a recovered client may receive events of a room which were sent before it joined
  - [5600](https://github.com/socketio/socket.io/pull/5600), [5678](https://github.com/socketio/socket.io/pull/5678): send the message of internal errors to the clients
  - [5623](https://github.com/socketio/socket.io/pull/5623), [5632](https://github.com/socketio/socket.io/pull/5632), [5643](https://github.com/socketio/socket.io/pull/5643): a client which changes its `auth` during the handshake would keep the previous one
  - [5447](https://github.com/socketio/socket.io/pull/5447): changes the signature of the acks with `ackTimeout`
- Another pull request was taken for the same problem: [5561](https://github.com/socketio/socket.io/pull/5561) and [5671](https://github.com/socketio/socket.io/pull/5671) ([5682](https://github.com/socketio/socket.io/pull/5682)), [5570](https://github.com/socketio/socket.io/pull/5570) ([5601](https://github.com/socketio/socket.io/pull/5601)), [5638](https://github.com/socketio/socket.io/pull/5638) ([5624](https://github.com/socketio/socket.io/pull/5624)), [5661](https://github.com/socketio/socket.io/pull/5661) ([5653](https://github.com/socketio/socket.io/pull/5653))
- New features or a new API, which should be decided upstream: [4885](https://github.com/socketio/socket.io/pull/4885), [5424](https://github.com/socketio/socket.io/pull/5424), [5478](https://github.com/socketio/socket.io/pull/5478), [5479](https://github.com/socketio/socket.io/pull/5479), [5507](https://github.com/socketio/socket.io/pull/5507), [5576](https://github.com/socketio/socket.io/pull/5576), [5602](https://github.com/socketio/socket.io/pull/5602), [5646](https://github.com/socketio/socket.io/pull/5646), [5669](https://github.com/socketio/socket.io/pull/5669), [5670](https://github.com/socketio/socket.io/pull/5670)
- Little benefit for us, or not reviewed enough to take it: [5559](https://github.com/socketio/socket.io/pull/5559), [5630](https://github.com/socketio/socket.io/pull/5630), [5644](https://github.com/socketio/socket.io/pull/5644), [5664](https://github.com/socketio/socket.io/pull/5664), [5675](https://github.com/socketio/socket.io/pull/5675), [5692](https://github.com/socketio/socket.io/pull/5692), [5695](https://github.com/socketio/socket.io/pull/5695), [5698](https://github.com/socketio/socket.io/pull/5698)
- Version bumps and examples: [4904](https://github.com/socketio/socket.io/pull/4904), [5573](https://github.com/socketio/socket.io/pull/5573), [5657](https://github.com/socketio/socket.io/pull/5657)

## Packages

The packages are published to GitHub Packages, under the `@monkeymed` scope. They are public, like this repository. The first revision of `socket.io` 4.8.4 is `@monkeymed/socket.io` 4.8.401: the patch version is multiplied by 100, plus the revision of the fork.

They are installed under their original name, so the imports do not change:

```json
{
  "dependencies": {
    "socket.io": "npm:@monkeymed/socket.io@4.8.401",
    "socket.io-client": "npm:@monkeymed/socket.io-client@4.8.401"
  }
}
```

The packages `engine.io`, `engine.io-client`, `engine.io-parser`, `socket.io-parser`, `socket.io-adapter` and `component-emitter` are installed automatically. If one of them is listed in the dependencies of the application, then it needs an alias too, otherwise the original package is installed next to it.

GitHub Packages needs a classic token with the `read:packages` scope to install a package, even a public one. In `.npmrc` (npm and Bun):

```
@monkeymed:registry=https://npm.pkg.github.com
//npm.pkg.github.com/:_authToken=${GITHUB_PACKAGES_TOKEN}
```

To publish a new revision, push a tag (`monkeymed-2` for the second one):

```
git tag monkeymed-2 && git push fork monkeymed-2
```

The workflow `.github/workflows/publish-fork.yml` compiles the packages, checks that they work together and publishes them.

## Tests

The suites of all the packages run for each push to this branch, see the [workflows](https://github.com/MonkeyMed/socket.io/actions).

## Update from upstream

```
git fetch origin
git rebase origin/main
```

When an upstream pull request is merged, its commit in this branch becomes empty or conflicts: skip it with `git rebase --skip`, and remove it from this file.
