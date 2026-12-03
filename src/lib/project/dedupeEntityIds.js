import uuid from "uuid/v4";

// Replaces, in a list of events and their children, the arguments naming an id
// of `renamed`
const renameInScript = (script, renamed) =>
  script.map((event) => {
    if (!event) {
      return event;
    }
    const args = {};
    Object.keys(event.args || {}).forEach((key) => {
      const value = event.args[key];
      args[key] =
        typeof value === "string" && renamed[value] ? renamed[value] : value;
    });
    const children = {};
    Object.keys(event.children || {}).forEach((key) => {
      children[key] = renameInScript(event.children[key] || [], renamed);
    });
    return {
      ...event,
      ...(event.args && { args }),
      ...(event.children && { children }),
    };
  });

// The same for every script of a scene, an actor or a trigger
const renameInScripts = (holder, renamed) => {
  const result = { ...holder };
  Object.keys(holder).forEach((key) => {
    if (/script$/i.test(key) && Array.isArray(holder[key])) {
      result[key] = renameInScript(holder[key], renamed);
    }
  });
  return result;
};

// An actor or a trigger belongs to one scene, under its own id. The editor
// keeps them by id: two with the same one show as one, and deleting it leaves
// the other scene pointing at nothing. Gives the later ones a new id, which the
// scripts of their scene follow.
const dedupeEntityIds = (scenes) => {
  const seen = new Set();
  return scenes.map((scene) => {
    const inScene = new Set();
    const renamed = {};
    const unique = (entity) => {
      let { id } = entity;
      if (seen.has(id)) {
        const newId = uuid();
        // an id used twice by one scene still names the first of the two
        if (!inScene.has(id)) {
          renamed[id] = newId;
        }
        id = newId;
      }
      seen.add(id);
      inScene.add(id);
      return id === entity.id ? entity : { ...entity, id };
    };
    const fixed = {
      ...scene,
      actors: scene.actors.map(unique),
      triggers: scene.triggers.map(unique),
    };
    if (Object.keys(renamed).length === 0) {
      return fixed;
    }
    return {
      ...renameInScripts(fixed, renamed),
      actors: fixed.actors.map((actor) => renameInScripts(actor, renamed)),
      triggers: fixed.triggers.map((trigger) =>
        renameInScripts(trigger, renamed)
      ),
    };
  });
};

export default dedupeEntityIds;
