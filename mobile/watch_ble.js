(() => {
  /** 之後手機連手錶用。UUID 與手錶 dashboard.cpp 相同。 */
  const SVC = "a1a10001-5e11-4c11-9a11-7869616f7931";
  const STAT = "a1a10002-5e11-4c11-9a11-7869616f7931";

  let device = null;
  let server = null;
  let connected = false;
  const listeners = [];

  function emit() {
    listeners.forEach((fn) => {
      try {
        fn({ connected, name: device && device.name });
      } catch (e) {}
    });
  }

  function supported() {
    return !!(navigator.bluetooth && navigator.bluetooth.requestDevice);
  }

  async function connect() {
    if (!supported()) {
      throw new Error("此環境沒有網頁藍牙，請用 Android Chrome 或之後的 App 殼");
    }
    device = await navigator.bluetooth.requestDevice({
      filters: [{ namePrefix: "XiaoYi" }, { namePrefix: "AI-Watch" }],
      optionalServices: [SVC],
    });
    device.addEventListener("gattserverdisconnected", () => {
      connected = false;
      server = null;
      emit();
    });
    server = await device.gatt.connect();
    try {
      const svc = await server.getPrimaryService(SVC);
      const stat = await svc.getCharacteristic(STAT);
      const raw = await stat.readValue();
      const text = new TextDecoder().decode(raw);
      console.log("[XiaoYiWatch]", device.name, text);
    } catch (e) {
      console.warn("[XiaoYiWatch] 已連上但還沒讀到狀態", e);
    }
    connected = true;
    emit();
  }

  async function disconnect() {
    try {
      if (device && device.gatt && device.gatt.connected) device.gatt.disconnect();
    } catch (e) {}
    connected = false;
    server = null;
    emit();
  }

  window.XiaoYiWatch = {
    supported,
    connect,
    disconnect,
    isConnected: () => connected,
    onChange: (fn) => {
      if (typeof fn === "function") listeners.push(fn);
    },
  };
})();
