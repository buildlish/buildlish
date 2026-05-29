#!/usr/bin/env node
import { program } from 'commander'

program
  .name('buildlish')
  .description('Buildlish Command Line Interface')
  .version('1.0.0')

// Server commands
import { registerDevCommands } from './commands/dev.js'
registerDevCommands(program)

// Database commands
import { registerDbCommands } from './commands/db.js'
registerDbCommands(program)

// Scaffolding commands
import { registerGenerateCommands } from './commands/generate.js'
registerGenerateCommands(program)

// Shell / REPL
import { registerShellCommand } from './commands/shell.js'
registerShellCommand(program)

// Service commands
import { registerServiceCommands } from './commands/service.js'
registerServiceCommands(program)

// User commands
import { registerUserCommands } from './commands/user.js'
registerUserCommands(program)

// Docker commands
import { registerDockerCommands } from './commands/docker.js'
registerDockerCommands(program)

// Info commands
import { registerInfoCommands } from './commands/info.js'
registerInfoCommands(program)

// MCP commands — Claude Desktop / Cursor / VS Code Copilot bridge
import { registerMcpCommands } from './commands/mcp.js'
registerMcpCommands(program)

program.parse()
