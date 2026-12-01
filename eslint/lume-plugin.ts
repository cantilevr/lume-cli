import type { ESLint, Rule } from "eslint";
import type { ClassExpression, Expression, MaybeNamedClassDeclaration, Program } from "estree";

type CommandClass = MaybeNamedClassDeclaration | ClassExpression;

const extendsLumeCommand: Rule.RuleModule = {
  meta: {
    type: "problem",
    messages: {
      notLumeCommand:
        "A command's default export is a class that extends LumeCommand, imported from #/lume-command.js.",
    },
    schema: [],
  },
  create(context) {
    return {
      Program(program) {
        const command = defaultExportedClass(program);
        if (!command || !extendsImportedLumeCommand(command, program)) {
          context.report({ node: command ?? program, messageId: "notLumeCommand" });
        }
      },
    };
  },
};

const commandHasHelp: Rule.RuleModule = {
  meta: {
    type: "problem",
    messages: {
      noDescription: "A command has a static description.",
      noExample: "A command has static examples, with at least one.",
    },
    schema: [],
  },
  create(context) {
    return {
      Program(program) {
        const command = defaultExportedClass(program);
        if (!command) {
          return;
        }
        if (!isNonEmptyString(staticValue(command, "description"))) {
          context.report({ node: command, messageId: "noDescription" });
        }
        if (!isNonEmptyArray(staticValue(command, "examples"))) {
          context.report({ node: command, messageId: "noExample" });
        }
      },
    };
  },
};

function defaultExportedClass(program: Program): CommandClass | undefined {
  for (const statement of program.body) {
    if (statement.type !== "ExportDefaultDeclaration") {
      continue;
    }
    const declaration = statement.declaration;
    if (declaration.type === "ClassDeclaration" || declaration.type === "ClassExpression") {
      return declaration;
    }
    if (declaration.type === "Identifier") {
      return classNamed(program, declaration.name);
    }
    return undefined;
  }
  return undefined;
}

function classNamed(program: Program, name: string): CommandClass | undefined {
  for (const statement of program.body) {
    if (statement.type === "ClassDeclaration" && statement.id.name === name) {
      return statement;
    }
  }
  return undefined;
}

function extendsImportedLumeCommand(command: CommandClass, program: Program): boolean {
  if (command.superClass?.type !== "Identifier") {
    return false;
  }
  const superClassName = command.superClass.name;
  return program.body.some(
    (statement) =>
      statement.type === "ImportDeclaration" &&
      statement.source.value === "#/lume-command.js" &&
      statement.specifiers.some(
        (specifier) =>
          specifier.type === "ImportSpecifier" &&
          specifier.imported.type === "Identifier" &&
          specifier.imported.name === "LumeCommand" &&
          specifier.local.name === superClassName,
      ),
  );
}

function staticValue(command: CommandClass, name: string): Expression | undefined {
  for (const member of command.body.body) {
    if (
      member.type === "PropertyDefinition" &&
      member.static &&
      member.key.type === "Identifier" &&
      member.key.name === name
    ) {
      return member.value ?? undefined;
    }
  }
  return undefined;
}

function isNonEmptyString(value: Expression | undefined): boolean {
  if (value?.type === "Literal") {
    return typeof value.value === "string" && value.value.length > 0;
  }
  return value?.type === "TemplateLiteral";
}

function isNonEmptyArray(value: Expression | undefined): boolean {
  return value?.type === "ArrayExpression" && value.elements.length > 0;
}

export const lumePlugin: ESLint.Plugin = {
  rules: {
    "extends-lume-command": extendsLumeCommand,
    "command-has-help": commandHasHelp,
  },
};
