import { execFileSync } from "node:child_process";
import { createServer } from "node:https";
import next from "next";

// Serve the existing build on loopback with a throwaway key. Keep production origin
// validation and secure cookies enabled without touching the system trust store.
const hostname = "127.0.0.1";
const port = Number(new URL(process.env.E2E_BASE_URL).port || 443);
const pem = execFileSync("openssl", [
	"req",
	"-x509",
	"-newkey",
	"ec",
	"-pkeyopt",
	"ec_paramgen_curve:P-256",
	"-nodes",
	"-days",
	"1",
	"-subj",
	`/CN=${hostname}`,
	"-addext",
	`subjectAltName=IP:${hostname}`,
	"-keyout",
	"-",
	"-out",
	"-",
]);
const app = next({ dev: false, hostname, port });
await app.prepare();
// Playwright pools API connections across UI steps. Keep idle sockets open between
// requests so a POST doesn't race the server closing a five-second-old connection.
createServer({ key: pem, cert: pem, keepAliveTimeout: 60_000 }, app.getRequestHandler()).listen(
	port,
	hostname,
);
