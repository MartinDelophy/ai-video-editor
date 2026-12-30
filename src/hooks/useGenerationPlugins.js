import { editorAnalytics } from "../lib/editorAnalytics.js";
import { useCallback, useEffect, useRef, useState } from "react";
import { getGenerationAdapter } from "../plugins/generation/adapters.js";
import { createIdleGenerationJob, createInitialConnections } from "../plugins/generation/contract.js";
import { commitGenerationOutputs } from "../plugins/generation/host.js";
import { GENERATION_PROVIDERS, getGenerationProvider } from "../plugins/generation/registry.js";

export function useGenerationPlugins({ userAssets = [], imageUrlRefs, onSaved, onOpenAssets, setSelectedLibraryAssetId, setUserAssets }) {
  const mountedRef = useRef(true);
  const connectionAttemptsRef = useRef({});
  const connectionControllersRef = useRef({});
  const activeJobRef = useRef(null);
  const [selectedPluginId, setSelectedPluginId] = useState(GENERATION_PROVIDERS[0].id);
  const [connections, setConnections] = useState(() => createInitialConnections(GENERATION_PROVIDERS));
  const [job, setJob] = useState(createIdleGenerationJob);

  useEffect(() => {
    mountedRef.current = true;
    const connectionControllers = connectionControllersRef.current;
    return () => {
      mountedRef.current = false;
      Object.values(connectionControllers).forEach((controller) => controller?.abort());
      activeJobRef.current?.controller.abort();
    };
  }, []);

  const cancelProviderConnect = useCallback((providerId) => {
    connectionAttemptsRef.current[providerId] = (connectionAttemptsRef.current[providerId] || 0) + 1;
    connectionControllersRef.current[providerId]?.abort();
    delete connectionControllersRef.current[providerId];
    setConnections((current) => {
      const { apiKey: _apiKey, ...connection } = current[providerId] || {};
      return {
        ...current,
        [providerId]: {
          ...connection,
          state: "disconnected",
          endpoint: current[providerId]?.endpoint || getGenerationProvider(providerId).defaultEndpoint || "",
          user: null,
          error: "",
          errorCode: "",
        },
      };
    });
  }, []);

  const connectProvider = useCallback((providerId, config = {}) => {
    const provider = getGenerationProvider(providerId);
    const adapter = getGenerationAdapter(providerId);
    const attempt = (connectionAttemptsRef.current[providerId] || 0) + 1;
    connectionAttemptsRef.current[providerId] = attempt;
    connectionControllersRef.current[providerId]?.abort();
    const controller = new AbortController();
    connectionControllersRef.current[providerId] = controller;
    const measurement = editorAnalytics.startTask("provider_connect", controller.signal, providerId);
    setConnections((current) => ({
      ...current,
      [providerId]: {
        ...current[providerId],
        state: provider.connectingState,
        endpoint: config.endpoint || current[providerId]?.endpoint || provider.defaultEndpoint || "",
        error: "",
        errorCode: "",
      },
    }));

    // Adapter connect is invoked before any await so popup authentication keeps
    // the original click activation.
    let connectionPromise;
    try {
      connectionPromise = adapter.connect({ config, signal: controller.signal });
    } catch (error) {
      connectionPromise = Promise.reject(error);
    }

    return Promise.resolve(connectionPromise).then((result) => {
      if (!mountedRef.current || connectionAttemptsRef.current[providerId] !== attempt) return result;
      measurement.complete();
      setConnections((current) => ({
        ...current,
        [providerId]: {
          ...current[providerId],
          ...result,
          state: "connected",
          error: "",
          errorCode: "",
        },
      }));
      return result;
    }).catch((error) => {
      measurement.fail(error);
      if (error?.code === "auth_cancelled" || error?.name === "AbortError" || !mountedRef.current || connectionAttemptsRef.current[providerId] !== attempt) return;
      const errorCode = error?.code || error?.error || "connection_failed";
      setConnections((current) => ({
        ...current,
        [providerId]: {
          ...current[providerId],
          state: "error",
          errorCode,
          error: error?.msg || error?.message || String(error),
        },
      }));
      throw error;
    }).finally(() => {
      if (connectionControllersRef.current[providerId] === controller) delete connectionControllersRef.current[providerId];
    });
  }, []);

  const disconnectProvider = useCallback(async (providerId) => {
    cancelProviderConnect(providerId);
    if (activeJobRef.current?.providerId === providerId) {
      activeJobRef.current.controller.abort();
      activeJobRef.current = null;
    }
    await getGenerationAdapter(providerId).disconnect?.({ connection: connections[providerId] });
    setJob(createIdleGenerationJob());
  }, [cancelProviderConnect, connections]);

  // Resolves to { ok, assetIds } (or { ok: false, code, message }) so callers
  // such as the AI chat can continue with the new assets. UI callers ignore it.
  // An optional caller `signal` (the chat's Stop) cancels this job directly.
  const generateProvider = useCallback(async (providerId, request, { signal } = {}) => {
    if (connections[providerId]?.state !== "connected") return { ok: false, code: "NOT_CONNECTED", message: `${providerId} is not connected.` };
    if (activeJobRef.current) return { ok: false, code: "BUSY", message: "Another generation is already running." };
    if (signal?.aborted) return { ok: false, code: "CANCELLED", message: "The generation was cancelled." };
    const adapter = getGenerationAdapter(providerId);
    const controller = new AbortController();
    activeJobRef.current = { providerId, controller };
    const measurement = editorAnalytics.startTask("generation", controller.signal, providerId);
    setJob({ state: "running", providerId, progress: null, message: "generating", errorCode: "", assetId: "" });
    // The caller's Stop follows the same rule as the Cancel button: ask the
    // provider to cancel, and drop the job unless it answers false (too late:
    // the clip is already charged, so it is still kept). Until that answer
    // arrives nothing is committed. A failed cancel request also drops the job.
    let stopDecision = null;
    const stopFromCaller = () => {
      if (stopDecision || activeJobRef.current?.controller !== controller) return;
      stopDecision = Promise.resolve()
        .then(() => adapter.cancel?.({ connection: connections[providerId] }))
        .then((stopped) => stopped !== false, () => true)
        .then((drop) => {
          if (drop && activeJobRef.current?.controller === controller) {
            activeJobRef.current = null;
            controller.abort();
            if (mountedRef.current) setJob({ state: "cancelled", providerId, progress: null, message: "cancelled", errorCode: "", assetId: "" });
          }
          return drop;
        });
    };
    signal?.addEventListener("abort", stopFromCaller, { once: true });
    try {
      const result = await adapter.generate({
        request,
        connection: connections[providerId],
        signal: controller.signal,
        onState: (state) => {
          if (mountedRef.current && activeJobRef.current?.controller === controller) {
            setJob((current) => ({ ...current, state, progress: null, message: state }));
          }
        },
        onProgress: (progress) => {
          if (mountedRef.current && activeJobRef.current?.controller === controller && Number.isFinite(progress)) {
            setJob((current) => ({ ...current, progress: Math.max(0, Math.min(100, progress)) }));
          }
        },
      });
      if (stopDecision && await stopDecision) return { ok: false, code: "CANCELLED", message: "The generation was cancelled." };
      if (!mountedRef.current || activeJobRef.current?.controller !== controller) return { ok: false, code: "CANCELLED", message: "The generation was cancelled." };
      const committed = await commitGenerationOutputs(result.outputs, {
        signal: controller.signal,
        imageUrlRefs,
        onSaved,
        setSelectedLibraryAssetId,
        setUserAssets,
      });
      if (!mountedRef.current || activeJobRef.current?.controller !== controller) return { ok: false, code: "CANCELLED", message: "The generation was cancelled." };
      measurement.complete();
      setJob({ state: "complete", providerId, progress: 100, message: "saved", errorCode: "", assetId: committed.selectedAssetId });
      return { ok: true, assetIds: committed.assetIds };
    } catch (error) {
      measurement.fail(error);
      const message = error?.msg || error?.message || String(error);
      if (error?.name !== "AbortError" && mountedRef.current && activeJobRef.current?.controller === controller) {
        setJob({ state: "error", providerId, progress: null, message, errorCode: error?.code || "", assetId: "" });
      }
      return { ok: false, code: error?.name === "AbortError" ? "CANCELLED" : (error?.code || "FAILED"), message };
    } finally {
      signal?.removeEventListener("abort", stopFromCaller);
      if (activeJobRef.current?.controller === controller) activeJobRef.current = null;
    }
  }, [connections, imageUrlRefs, onSaved, setSelectedLibraryAssetId, setUserAssets]);

  const cancelGeneration = useCallback(async () => {
    const active = activeJobRef.current;
    if (!active) return;
    const stopped = await getGenerationAdapter(active.providerId).cancel?.({ connection: connections[active.providerId] });
    // false: too late to stop it at the provider, so keep waiting for the result.
    if (stopped === false || activeJobRef.current !== active) return stopped;
    active.controller.abort();
    activeJobRef.current = null;
    setJob({ state: "cancelled", providerId: active.providerId, progress: null, message: "cancelled", errorCode: "", assetId: "" });
    return stopped;
  }, [connections]);

  const openGeneratedAsset = useCallback(() => {
    if (!job.assetId) return;
    setSelectedLibraryAssetId(job.assetId);
    onOpenAssets();
  }, [job.assetId, onOpenAssets, setSelectedLibraryAssetId]);

  return {
    referenceAssets: userAssets.filter(asset => asset.type === "video" && asset.blob instanceof Blob),
    selectedPluginId,
    setSelectedPluginId,
    connections,
    connectProvider,
    disconnectProvider,
    cancelProviderConnect,
    generateProvider,
    cancelGeneration,
    connectPuter: () => connectProvider("puter"),
    cancelPuterConnect: () => cancelProviderConnect("puter"),
    disconnectPuter: () => disconnectProvider("puter"),
    generateWithPuter: (request) => generateProvider("puter", request),
    connectImagineArt: (apiKey) => connectProvider("imagineart", { apiKey }),
    disconnectImagineArt: () => disconnectProvider("imagineart"),
    generateWithImagineArt: (request) => generateProvider("imagineart", request),
    connectAtlasCloud: (apiKey) => connectProvider("atlascloud", { apiKey }),
    disconnectAtlasCloud: () => disconnectProvider("atlascloud"),
    generateWithAtlasCloud: (request) => generateProvider("atlascloud", request),
    connectMagicHour: (apiKey) => connectProvider("magichour", { apiKey }),
    disconnectMagicHour: () => disconnectProvider("magichour"),
    generateWithMagicHour: (request) => generateProvider("magichour", request),
    connectMartLLM: (apiKey) => connectProvider("martllm", { apiKey }),
    disconnectMartLLM: () => disconnectProvider("martllm"),
    generateWithMartLLM: (request) => generateProvider("martllm", request),
    connectLoopling: (apiKey) => connectProvider("loopling", { apiKey }),
    disconnectLoopling: () => disconnectProvider("loopling"),
    generateWithLoopling: (request) => generateProvider("loopling", request),
    connectStudioRouter: (apiKey) => connectProvider("studiorouter", { apiKey }),
    disconnectStudioRouter: () => disconnectProvider("studiorouter"),
    generateWithStudioRouter: (request) => generateProvider("studiorouter", request),
    connectHaryAI: (apiKey) => connectProvider("haryai", { apiKey }),
    disconnectHaryAI: () => disconnectProvider("haryai"),
    generateWithHaryAI: (request) => generateProvider("haryai", request),
    connectWan: (config) => connectProvider("wan", config),
    disconnectWan: () => disconnectProvider("wan"),
    generateWithWan: (request) => generateProvider("wan", request),
    connectLiteLLM: (endpoint, apiKey) => connectProvider("litellm", { endpoint, apiKey }),
    disconnectLiteLLM: () => disconnectProvider("litellm"),
    generateWithLiteLLM: (request) => generateProvider("litellm", request),
    connectComfyUI: (endpoint) => connectProvider("comfyui", { endpoint }),
    connectWebUI: (endpoint) => connectProvider("webui", { endpoint }),
    disconnectLocal: disconnectProvider,
    cancelLocalJob: cancelGeneration,
    generateWithComfyUI: (request) => generateProvider("comfyui", request),
    generateWithWebUI: (request) => generateProvider("webui", request),
    job,
    openGeneratedAsset,
  };
}
