import { View, div } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import * as herdrApi from "herdr";
import { theme, shared, setShared, nextCommand, exec, readTextFile, watchFolder, appHome, checking, window } from "herdr";
import { createHost, reloadPlugins, dispatchVerb, statusSnapshot } from "./core.js";

const CONFIG_PATH = `${appHome()}/herdr-plugins/plugins.json`;
const STATUS_KEY = "herdr.plugins.status.v1";
const REQUEST_KEY = "herdr.plugins.requests.v1";

function clone(value) {
  return JSON.parse(JSON.stringify(value ?? null));
}

export default class HerdrPlugins extends View {
  init(_props, cx) {
    this.host = createHost({});
    this.host.herdr = {
      ...herdrApi,
      shared,
      setShared,
      hc: async (args) => await exec("hc", args),
    };
    this.error = null;
    this.last = null;
    this.watch = null;
    this.tick = 0;
    if (checking()) return;
    this.boot();
    cx.spawn(() => this.watchConfig(cx));
    this.listen(cx);
  }

  async boot() {
    try {
      await this.reload();
    } catch (error) {
      this.error = String(error?.message || error);
    }
  }

  async reload() {
    const modDir = `${appHome()}/mods/herdr-plugins`;
    const status = await reloadPlugins(this.host, {
      configPath: CONFIG_PATH,
      readText: (path) => {
        if (path.endsWith("plugins.json")) return readTextFile(path);
        const name = path.replace(/^.*plugins\//, "");
        return readTextFile(`${modDir}/plugins/${name}`);
      },
      importModule: async (path) => {
        const name = path.replace(/^.*plugins\//, "").replace(/\.js$/, "");
        if (name === "revive") return await import("./plugins/revive.js");
        if (name === "state-sync") return await import("./plugins/state-sync.js");
        throw new Error(`unknown plugin source ${path}`);
      },
    });
    setShared(STATUS_KEY, statusSnapshot(this.host));
    this.error = status.ok ? null : status.errors.join("; ");
    this.last = { action: "reload", generation: status.generation, at: Date.now() };
    return status;
  }

  async watchConfig(cx) {
    const dir = `${appHome()}/herdr-plugins`;
    const sourceDir = `${appHome()}/mods/herdr-plugins/plugins`;
    for (;;) {
      try {
        if (window()?.visible === false) {
          await new Promise((resolve) => setTimeout(resolve, 2000));
          continue;
        }
        const pending = watchFolder(dir);
        const sourcePending = watchFolder(sourceDir);
        await Promise.race([pending, sourcePending]);
        pending.cancel();
        sourcePending.cancel();
        await this.reload();
        cx.notify();
      } catch (error) {
        this.error = String(error?.message || error);
        cx.notify();
      }
    }
  }

  listen(cx) {
    if (checking()) return;
    const loop = async () => {
      for (;;) {
        const command = await nextCommand();
        await this.command(command);
        cx.notify();
      }
    };
    cx.spawn(loop);
  }

  async command(command) {
    const requests = clone(shared(REQUEST_KEY)) || [];
    const request = requests.find((item) => item.id === command) || {};
    try {
      if (command === "herdr-plugins.reload") this.last = await this.reload();
      else if (command === "herdr-plugins.status") this.last = statusSnapshot(this.host);
      else if (command === "herdr-plugins.revive-queue") {
        this.last = await dispatchVerb(this.host, {
          verb: "revive.queue",
          payload: { terminal: request.terminal || `revived-${Date.now()}`, ...request },
        });
      } else if (command === "herdr-plugins.sync-snapshot") {
        this.last = await dispatchVerb(this.host, { verb: "state.snapshot", payload: request });
      } else if (command === "herdr-plugins.sync-apply") {
        this.last = await dispatchVerb(this.host, { verb: "state.reconcile", payload: request });
      } else {
        this.last = await dispatchVerb(this.host, { verb: command, payload: request });
      }
      this.error = null;
    } catch (error) {
      this.error = String(error?.message || error);
    }
  }

  render() {
    const t = theme();
    const status = shared(STATUS_KEY) || {};
    const plugins = Array.isArray(status.plugins) ? status.plugins : [];
    return v_flex()
      .id("herdr-plugins-root")
      .size_full()
      .bg(t.surface)
      .child(
        h_flex()
          .h(34)
          .px(10)
          .gap(8)
          .items_center()
          .border_b(1)
          .border_color(t.border)
          .child(div().text_size(12.5).font_semibold().text_color(t.foreground).child("Plugins"))
          .child(div().flex_1().text_size(10).text_color(t.dim).child(`generation ${status.generation ?? 0}`))
      )
      .child(
        v_flex()
          .flex_1()
          .px(10)
          .py(6)
          .gap(4)
          .children(plugins.map((plugin) =>
            h_flex()
              .gap(6)
              .text_size(11)
              .child(div().text_color(t.accent).child(plugin.id))
              .child(div().text_color(t.dim).child((plugin.verbs || []).join(", ")))
          ))
      )
      .when(Boolean(this.error), (el) => el.child(
        div().px(10).py(6).text_size(10.5).text_color(t.ansi1).child(this.error)
      ))
      .child(
        div()
          .px(10)
          .py(6)
          .border_t(1)
          .border_color(t.border)
          .text_size(9.5)
          .text_color(t.dim)
          .child("Config: herdr-plugins/plugins.json. Commands: herdr-plugins.*. jcode/kcode unchanged.")
      );
  }
}
