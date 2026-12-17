import { Client } from "pg";
import { AdminAlreadyProvisionedError, ProvisioningPermissionError, provisionFirstAdmin } from "../services/admin-provisioning.js";

function prompt(label: string, hidden = false): Promise<string> {
  const input = process.stdin;
  const output = process.stdout;
  if (!input.isTTY || typeof input.setRawMode !== "function") {
    return Promise.reject(new Error("Run this command in an interactive terminal."));
  }

  return new Promise((resolve, reject) => {
    let value = "";
    output.write(label);
    input.setEncoding("utf8");
    input.setRawMode(true);
    input.resume();

    const finish = (error?: Error) => {
      input.off("data", onData);
      input.setRawMode(false);
      input.pause();
      output.write("\n");
      if (error) reject(error);
      else resolve(value);
    };

    const onData = (chunk: string | Buffer) => {
      for (const character of chunk.toString("utf8")) {
        if (character === "\u0003") {
          finish(new Error("Provisioning cancelled."));
          return;
        }
        if (character === "\r" || character === "\n") {
          finish();
          return;
        }
        if (character === "\u007f" || character === "\b") {
          value = Array.from(value).slice(0, -1).join("");
          if (!hidden) output.write("\b \b");
          continue;
        }
        if (character < " ") continue;
        value += character;
        if (!hidden) output.write(character);
      }
    };

    input.on("data", onData);
  });
}

function validateOwnerConnectionString(connectionString: string) {
  let parsed: URL;
  try {
    parsed = new URL(connectionString);
  } catch {
    throw new Error("Enter a valid PostgreSQL connection URL.");
  }
  if (
    (parsed.protocol !== "postgres:" && parsed.protocol !== "postgresql:") ||
    decodeURIComponent(parsed.username) !== "neondb_owner"
  ) {
    throw new Error("The connection must use the neondb_owner login; runtime credentials are not accepted.");
  }

  // Keep TLS configuration in pg options, as in the backend pool module.
  for (const option of ["sslmode", "sslcert", "sslkey", "sslrootcert"]) {
    parsed.searchParams.delete(option);
  }
  return parsed.toString();
}

async function main() {
  let connectionString = "";
  let password = "";
  let client: Client | undefined;

  try {
    connectionString = validateOwnerConnectionString(
      await prompt("neondb_owner PostgreSQL connection URL (hidden): ", true),
    );
    client = new Client({
      connectionString,
      ssl: { rejectUnauthorized: true },
      enableChannelBinding: true,
      connectionTimeoutMillis: 5_000,
      statement_timeout: 10_000,
      query_timeout: 12_000,
    });
    await client.connect();

    const fullName = await prompt("Administrator full name: ");
    const email = await prompt("Administrator email: ");
    password = await prompt("Administrator password (hidden): ", true);

    await provisionFirstAdmin(client, { fullName, email, password });
    console.log("The first AstroPrism administrator account was provisioned.");
  } catch (error) {
    if (error instanceof AdminAlreadyProvisionedError || error instanceof ProvisioningPermissionError) {
      console.error(error.message);
    } else if (typeof error === "object" && error !== null && "issues" in error) {
      const issue = (error as { issues?: Array<{ message?: unknown }> }).issues?.[0]?.message;
      console.error(typeof issue === "string" ? `Input validation failed: ${issue}` : "Input validation failed.");
    } else if (typeof error === "object" && error !== null && "code" in error && error.code === "23505") {
      console.error("That email address already belongs to an account; no administrator was created.");
    } else if (error instanceof Error && [
      "Run this command in an interactive terminal.",
      "Provisioning cancelled.",
      "Enter a valid PostgreSQL connection URL.",
      "The connection must use the neondb_owner login; runtime credentials are not accepted.",
    ].includes(error.message)) {
      console.error(error.message);
    } else {
      console.error("Provisioning failed. No credentials or database error details were printed; the transaction was rolled back when possible.");
    }
    process.exitCode = 1;
  } finally {
    password = "";
    connectionString = "";
    if (client) {
      try {
        await client.end();
      } catch {
        console.error("The temporary database connection could not close cleanly.");
        process.exitCode = 1;
      }
    }
  }
}

void main();
