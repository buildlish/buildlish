import { Command } from "commander";
import ora from "ora";
import inquirer from "inquirer";
import { bootstrap, getDb } from "../bootstrap.js";
import { ui } from "../utils/ui.js";

export function registerUserCommands(program: Command) {
  const user = program.command("user").description("User management commands");

  user
    .command("create")
    .description("Create a new user (interactive)")
    .option("-n, --name <name>", "Full name")
    .option("-u, --username <username>", "Username")
    .option("-e, --email <email>", "Email address")
    .option("-p, --password <password>", "Password")
    .option("-t, --type <type>", "User type", "employee")
    .action(async (opts) => {
      let name: string = "",
        username: string = "",
        email: string = "",
        password: string = "",
        type: string = "employee";

      if (opts.name && opts.email && opts.password) {
        name = opts.name;
        username = opts.username || opts.email.split("@")[0];
        email = opts.email;
        password = opts.password;
        type = opts.type;
      } else {
        const answers = await inquirer.prompt([
          {
            type: "input",
            name: "name",
            message: "Full name:",
            validate: (v: string) => v.length > 0 || "Required",
          },
          {
            type: "input",
            name: "email",
            message: "Email:",
            validate: (v: string) => v.includes("@") || "Invalid email",
          },
          {
            type: "password",
            name: "password",
            message: "Password:",
            mask: "*",
            validate: (v: string) => v.length >= 8 || "Min 8 characters",
          },
          {
            type: "list",
            name: "type",
            message: "User type:",
            choices: ["admin", "internal", "portal", "api"],
            default: "internal",
          },
        ]);

        name = answers.name;
        email = answers.email;
        password = answers.password;
        type = answers.type;
      }

      const spinner = ora("Creating user...").start();
      try {
        await bootstrap({ db: true, modules: true });

        const { ModelRegistry } = await import("@buildlish/core");
        const User = ModelRegistry.get("users");
        if (!User) throw new Error("User model not registered");

        // Hash password
        const bcrypt = await import("bcryptjs");
        const passwordHash = await bcrypt.default.hash(password, 10);

        const nameParts = name.split(" ");
        const firstName = nameParts[0];
        const lastName = nameParts.slice(1).join(" ") || "";

        const user = await User.create({
          username,
          firstName,
          lastName,
          email,
          password: passwordHash,
          type,
          status: "active",
        });

        spinner.succeed(`User created: ${email} (ID: ${(user as any).id})`);
      } catch (error: any) {
        spinner.fail(`Failed to create user: ${error.message}`);
        process.exit(1);
      }
      process.exit(0);
    });

  user
    .command("list")
    .alias("ls")
    .description("List all users")
    .option("-l, --limit <n>", "Limit results", "50")
    .action(async (opts) => {
      const spinner = ora("Loading users...").start();
      try {
        await bootstrap({ db: true, modules: true });

        const { ModelRegistry } = await import("@buildlish/core");
        const User = ModelRegistry.get("users");
        if (!User) throw new Error("User model not registered");

        const users = (await User.findAll({
          limit: parseInt(opts.limit),
          orderBy: { firstName: "asc" },
        })) as any[];

        spinner.stop();
        ui.title("Users");

        const rows = users.map((u) => [
          u.id?.substring(0, 8) + "...",
          u.firstName || "-",
          u.email || "-",
          u.type || "-",
          u.status || "-",
        ]);

        ui.table(["ID", "Name", "Email", "Type", "Status"], rows);
        ui.blank();
        ui.info(`Showing ${users.length} users`);
        ui.blank();
      } catch (error: any) {
        spinner.fail(`Failed to list users: ${error.message}`);
        process.exit(1);
      }
      process.exit(0);
    });

  user
    .command("reset-password")
    .description("Reset a user password")
    .argument("<email>", "User email")
    .action(async (email: string) => {
      const { password } = await inquirer.prompt([
        {
          type: "password",
          name: "password",
          message: "New password:",
          mask: "*",
          validate: (v: string) => v.length >= 8 || "Min 8 characters",
        },
      ]);

      const spinner = ora("Updating password...").start();
      try {
        await bootstrap({ db: true, modules: true });

        const bcrypt = await import("bcryptjs");
        const passwordHash = await bcrypt.default.hash(password, 10);

        const { ModelRegistry } = await import("@buildlish/core");
        const User = ModelRegistry.get("users");
        if (!User) throw new Error("User model not found");

        const users = (await User.findAll({ where: { email } })) as any[];
        if (users.length === 0) {
          spinner.fail(`No user found with email: ${email}`);
          process.exit(1);
        }

        await User.update(users[0].id, {
          password: passwordHash,
          passwordChangedAt: new Date(),
        });

        spinner.succeed(`Password reset for ${email}`);
      } catch (error: any) {
        spinner.fail(`Failed to reset password: ${error.message}`);
        process.exit(1);
      }
      process.exit(0);
    });

  user
    .command("unlock")
    .description("Unlock a user account")
    .argument("<email>", "User email")
    .action(async (email: string) => {
      const spinner = ora("Unlocking user...").start();
      try {
        await bootstrap({ db: true, modules: true });

        const { ModelRegistry } = await import("@buildlish/core");
        const User = ModelRegistry.get("users");
        if (!User) throw new Error("User model not found");

        const users = (await User.findAll({ where: { email } })) as any[];
        if (users.length === 0) {
          spinner.fail(`No user found with email: ${email}`);
          process.exit(1);
        }

        await User.update(users[0].id, {
          failedLoginAttempts: 0,
          lockedUntil: null,
        });

        spinner.succeed(`User unlocked: ${email}`);
      } catch (error: any) {
        spinner.fail(`Failed to unlock user: ${error.message}`);
        process.exit(1);
      }
      process.exit(0);
    });
}
