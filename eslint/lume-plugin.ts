import type { ESLint, Rule } from "eslint";
import type { ClassExpression, Expression, MaybeNamedClassDeclaration, Program } from "estree";

type CommandClass = MaybeNamedClassDeclaration | ClassExpression;

const extendsLumeCommand: Rule.RuleModule = {
  meta: {
    type: "problem",
    messages: {
      notLumeCommand: "A command's default export is a class that extends LumeCommand.",
    },
    schema: [],
  },
  create(context) {
    return {
      Program(program) {
        const command = defaultExportedClass(program);
        if (
          command?.superClass?.type !== "Identifier" ||
          command.superClass.name !== "LumeCommand"
        ) {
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
    return undefined;
  }
  return undefined;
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
