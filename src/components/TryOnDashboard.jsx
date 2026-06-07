import React, { useEffect, useState } from "react";
import { Client } from "@gradio/client";

export default function TryOnDashboard() {
  const [humanImage, setHumanImage] = useState(null);
  const [clothImage, setClothImage] = useState(null);
  const [outputImage, setOutputImage] = useState(null);

  const [category, setCategory] = useState("upper");

  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");

  // LOAD SESSION HUMAN IMAGE
  useEffect(() => {
    const savedHuman = sessionStorage.getItem("vton_human");
    if (savedHuman) {
      setHumanImage(savedHuman);
    }
  }, []);

  // FILE UPLOAD
  const handleUpload = (e, type) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onloadend = () => {
      const base64 = reader.result;
      if (type === "human") {
        setHumanImage(base64);
        // SAVE SESSION
        sessionStorage.setItem("vton_human", base64);
      } else {
        setClothImage(base64);
      }
    };
    reader.readAsDataURL(file);
  };

  // RESET SESSION
  const startNewSession = () => {
    sessionStorage.removeItem("vton_human");
    setHumanImage(null);
    setClothImage(null);
    setOutputImage(null);
    setError("");
    setStatus("");
  };

  // CONNECT TO MODEL
  const connectModel = async () => {
    const hfToken = import.meta.env.VITE_HF_TOKEN;

    if (category === "upper") {
      setStatus("Loading IDM-VTON model (Upper Body Expert)...");
      return await Client.connect("yisol/IDM-VTON", { token: hfToken });
    }

    if (category === "lower") {
      setStatus("Loading CatVTON model (Lower Body Expert)...");
      return await Client.connect("zhengchong/CatVTON", { token: hfToken });
    }

    setStatus("Loading OOTDiffusion model (Full Outfit Expert)...");
    return await Client.connect("levihsu/OOTDiffusion", { token: hfToken });
  };

  // MAIN GENERATION
  const processTryOn = async () => {
    try {
      setLoading(true);
      setError("");
      setOutputImage(null);

      if (!humanImage || !clothImage) {
        throw new Error("Please upload both a model/human snapshot and a garment image.");
      }

      setStatus("Converting graphics into transmission data blocks...");
      const humanBlob = await (await fetch(humanImage)).blob();
      const clothBlob = await (await fetch(clothImage)).blob();

      // CONNECT TO TARGET API GATEWAY
      const client = await connectModel();
      let result;

      // ==========================================
      // UPPER BODY (IDM-VTON Pipeline Structure)
      // ==========================================
      if (category === "upper") {
        setStatus("Parsing layers and blending upper apparel textures...");
        result = await client.predict("/tryon", [
          {
            background: humanBlob,
            layers: [],
            composite: null,
          },
          clothBlob,
          "Upper body clothing items",
          true,  // is_checked
          false, // is_checked_crop
          30,    // denoise_steps
          42,    // seed
        ]);
      }

      // ==========================================
      // LOWER BODY (CatVTON Pipeline Structure)
      // ==========================================
      else if (category === "lower") {
        setStatus("Synthesizing parameters and draping lower garment cutout...");
        result = await client.predict("/submit", [
          humanBlob,
          clothBlob,
          "lower",
        ]);
      }

      // ==========================================
      // FULL OUTFIT (OOTDiffusion Full-Body Adjustments)
      // ==========================================
      else {
        setStatus("Draping full outfit garment architecture (Dresses/Suits)...");
        // Adjusted prediction array explicitly signaling full-body interpolation 
        result = await client.predict("/process_hd", [
          humanBlob,
          clothBlob,
          "fullbody", // Key fix parameter signaling full body model composition
          1,          // model selection index for fullbody tracking
          42,         // seed
        ]);
      }

      console.log("Model response container context:", result);

      // ==========================================
      // EXTRACTION ENGINE (Polymorphic JSON Parsing)
      // ==========================================
      let generatedImage = null;

      if (result?.data) {
        for (const item of result.data) {
          if (typeof item === "string") {
            generatedImage = item;
            break;
          }
          if (item?.url) {
            generatedImage = item.url;
            break;
          }
          // Fallback parsing logic for nested image array payloads
          if (Array.isArray(item) && item[0]?.image?.url) {
            generatedImage = item[0].image.url;
            break;
          }
          if (Array.isArray(item) && typeof item[0] === "string") {
            generatedImage = item[0];
            break;
          }
        }
      }

      if (!generatedImage) {
        throw new Error("The API computation finalized but returned empty dataset images.");
      }

      setOutputImage(generatedImage);
      setStatus("Generation complete!");
    } catch (err) {
      console.error(err);
      if (err.message?.includes("Could not resolve app config")) {
        setError("HuggingFace distributed cluster space is currently sleeping. Please trigger again in 15 seconds to finish container hot-start.");
      } else if (err.message?.includes("404")) {
        setError("Pipeline mapping missing (404 Error). The target public server container is currently refreshing components.");
      } else if (err.message?.includes("503")) {
        setError("Upstream public server capacity limit hit. Retrying usually secures an execution thread block.");
      } else {
        setError(err.message || "Synthesizer runtime processing error.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto p-6 grid lg:grid-cols-3 gap-6">

      {/* LEFT CONFIGURATION CONTROL PANEL */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col justify-between h-fit">
        <div>
          <h2 className="text-xl font-bold mb-5 tracking-tight text-slate-100">
            AI Virtual Try-On Studio
          </h2>

          {/* CLOTHING SELECTION MATRIX SECTOR */}
          <div className="mb-5">
            <label className="block mb-2 text-xs uppercase tracking-wider font-semibold text-slate-400">
              Step 1: Select Outfit Classification
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 focus:border-indigo-500 rounded-xl p-3 text-sm text-slate-200 outline-none transition"
            >
              <option value="upper">Upper Clothing (IDM-VTON)</option>
              <option value="lower">Lower Clothing (CatVTON)</option>
              <option value="full">Full Outfit (OOTDiffusion)</option>
            </select>

            <div className="mt-2.5 p-3 rounded-xl bg-slate-950/50 border border-slate-800 text-[11px] text-slate-400 space-y-1">
              <p>👕 <strong className="text-slate-300">Upper Body</strong>: T-Shirts, Hoodies, Coats, Cardigans</p>
              <p>👖 <strong className="text-slate-300">Lower Body</strong>: Trousers, Cargo Pants, Skirts, Shorts</p>
              <p>👗 <strong className="text-slate-300">Full Outfit</strong>: Overalls, Jumpsuits, Mini/Maxi Dresses</p>
            </div>
          </div>

          {/* HUMAN PROFILE LOAD SECTOR */}
          <div className="mb-5">
            <label className="block mb-2 text-xs uppercase tracking-wider font-semibold text-slate-400">
              Step 2: Upload Target Profile
            </label>
            <div className="flex items-center justify-center w-full">
              <label className="flex flex-col items-center justify-center w-full h-fit border border-dashed border-slate-800 hover:border-indigo-500/50 bg-slate-950/40 rounded-xl cursor-pointer p-4 transition group">
                <span className="text-xs text-slate-400 group-hover:text-slate-300 transition">Select avatar snapshot file</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleUpload(e, "human")}
                  className="hidden"
                />
              </label>
            </div>

            {humanImage && (
              <div className="mt-3 relative border border-slate-800 rounded-xl overflow-hidden shadow-inner">
                <img
                  src={humanImage}
                  alt="Human Target Structure"
                  className="w-full h-52 object-cover brightness-95"
                />
                <div className="absolute top-2 right-2 bg-indigo-600/90 text-[10px] font-bold tracking-wider text-white px-2 py-0.5 rounded-md backdrop-blur-sm">
                  SESSION CACHED
                </div>
              </div>
            )}
          </div>

          {/* GARMENT TEXTURE CUTOUT LOAD SECTOR */}
          <div className="mb-6">
            <label className="block mb-2 text-xs uppercase tracking-wider font-semibold text-slate-400">
              Step 3: Upload Apparel Cutout
            </label>
            <div className="flex items-center justify-center w-full">
              <label className="flex flex-col items-center justify-center w-full h-fit border border-dashed border-slate-800 hover:border-indigo-500/50 bg-slate-950/40 rounded-xl cursor-pointer p-4 transition group">
                <span className="text-xs text-slate-400 group-hover:text-slate-300 transition">Select apparel product file</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleUpload(e, "cloth")}
                  className="hidden"
                />
              </label>
            </div>

            {clothImage && (
              <div className="mt-3 border border-slate-800 rounded-xl overflow-hidden shadow-inner">
                <img
                  src={clothImage}
                  alt="Garment Layer Patch"
                  className="w-full h-52 object-cover"
                />
              </div>
            )}
          </div>
        </div>

        {/* WORKSPACE ACTION RUNTIME RIG */}
        <div className="space-y-2 pt-4 border-t border-slate-800/80">
          <button
            onClick={processTryOn}
            disabled={loading}
            className="w-full bg-gradient-to-r from-indigo-500 to-violet-600 hover:from-indigo-600 hover:to-violet-700 disabled:from-slate-800 disabled:to-slate-800 text-white font-semibold py-3 px-4 rounded-xl text-sm transition tracking-wide disabled:text-slate-500 disabled:cursor-not-allowed shadow-lg shadow-indigo-500/10"
          >
            {loading ? "Synthesizing Layout Layers..." : "Compute Virtual Try-On Render"}
          </button>

          <button
            onClick={startNewSession}
            className="w-full bg-slate-950/50 text-slate-400 hover:text-slate-200 border border-slate-800 hover:border-slate-700 py-2.5 rounded-xl text-xs font-medium transition"
          >
            Clear Runtime Workspace
          </button>
        </div>
      </div>

      {/* RIGHT DISPLAY CANVAS WRAPPER */}
      <div className="lg:col-span-2 bg-slate-900 border border-slate-800 rounded-2xl p-6 min-h-[650px] flex items-center justify-center shadow-2xl relative overflow-hidden">
        
        {/* LOADING SHIELD MODAL CONTAINER */}
        {loading && (
          <div className="text-center animate-fadeIn z-10 max-w-sm">
            <div className="w-12 h-12 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto mb-4 glow-pulse"></div>
            <p className="text-sm font-semibold tracking-wide uppercase text-slate-200">
              {status}
            </p>
            <p className="text-[11px] text-slate-500 mt-2 leading-relaxed">
              Allocating network structures. Distributed open tier models normally resolve layout calculation metrics within 20-45 seconds depending on queuing load.
            </p>
          </div>
        )}

        {/* ERROR SHIELD MODAL CONTAINER */}
        {!loading && error && (
          <div className="max-w-md bg-rose-950/30 border border-rose-900/50 rounded-xl p-5 text-center">
            <h3 className="text-rose-400 text-xs font-bold uppercase tracking-wider mb-1.5">
              Generation Framework Halt
            </h3>
            <p className="text-rose-300/90 text-xs leading-relaxed">
              {error}
            </p>
          </div>
        )}

        {/* STAGE RESULT IMAGE VIEWPORT */}
        {!loading && !error && outputImage && (
          <div className="w-full text-center animate-fadeIn">
            <img
              src={outputImage}
              alt="Completed Synthesis Render Viewport"
              className="max-h-[600px] w-auto mx-auto rounded-xl shadow-2xl border border-slate-800/60 object-contain"
            />
            <a
              href={outputImage}
              target="_blank"
              rel="noreferrer"
              className="inline-block mt-4 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-medium px-4 py-2 rounded-lg transition"
            >
              Open Original Raw Resolution Asset
            </a>
          </div>
        )}

        {/* EMPTY PLACEHOLDER CONTAINER DISPLAY */}
        {!loading && !error && !outputImage && (
          <div className="text-center text-slate-500 select-none max-w-xs space-y-2">
            <div className="text-4xl filter grayscale contrast-125 mb-1 opacity-70">
              ✨
            </div>
            <p className="text-xs font-medium text-slate-400">
              Studio Render Framework Idle
            </p>
            <p className="text-[11px] text-slate-600 leading-relaxed">
              Configure parameters on the left controls and hit generate to trigger the specialized neural architecture layers.
            </p>
          </div>
        )}

      </div>
    </div>
  );
}