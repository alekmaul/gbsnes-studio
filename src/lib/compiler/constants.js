// Project constants: a named number, replaced by its value at compile time
// (nothing of them exists in the ROM).

// {type:"constant", value:"<id>"} -> {type:"number", value:N}, at any depth
// of an event's args. Unknown constant: 0 and a warning.
export const resolveConstantArgs = (args, constants = [], warnings, fields) => {
  if (typeof args === "string") {
    // @NAME@ in a text (dialogue...): only the names that exist are replaced,
    // any other "@" stays as typed. Names may contain spaces.
    if (args.indexOf("@") === -1) {
      return args;
    }
    let text = args;
    constants.forEach((c) => {
      if (c.name) {
        text = text.split(`@${c.name}@`).join(`${c.value}`);
      }
    });
    return text;
  }
  if (!args || typeof args !== "object") {
    return args;
  }
  if (Array.isArray(args)) {
    return args.map((a) => resolveConstantArgs(a, constants, warnings));
  }
  if (args.type === "constant" && Object.keys(args).length <= 2) {
    const constant = constants.find((c) => c.id === args.value);
    if (!constant && warnings) {
      warnings(`Constant "${args.value}" not found, 0 used instead.`);
    }
    return { type: "number", value: constant ? constant.value : 0 };
  }
  let changed = false;
  const out = {};
  Object.keys(args).forEach((key) => {
    const v = args[key];
    // a plain number field (not a union): the constant becomes the number itself
    const field = fields && fields.find((f) => f.key === key);
    if (
      field &&
      field.type !== "union" &&
      v &&
      typeof v === "object" &&
      v.type === "constant"
    ) {
      const constant = constants.find((c) => c.id === v.value);
      if (!constant && warnings) {
        warnings(`Constant "${v.value}" not found, 0 used instead.`);
      }
      out[key] = constant ? constant.value : 0;
      changed = true;
      return;
    }
    // children (script arrays) are compiled later with their own events
    if (key === "true" || key === "false" || key === "script") {
      out[key] = v;
      return;
    }
    const r = resolveConstantArgs(v, constants, warnings);
    if (r !== v) {
      changed = true;
    }
    out[key] = r;
  });
  return changed ? out : args;
};

// "@NAME@" in a math expression -> the value, as text
export const replaceConstantTokens = (expression, constants = [], warnings) => {
  if (typeof expression !== "string" || expression.indexOf("@") === -1) {
    return expression;
  }
  return expression.replace(/@([^@\s]+)@/g, (match, name) => {
    const constant = constants.find((c) => c.name === name);
    if (!constant) {
      if (warnings) {
        warnings(`Constant "${name}" not found in expression, 0 used instead.`);
      }
      return "0";
    }
    return constant.value < 0 ? `(${constant.value})` : `${constant.value}`;
  });
};
