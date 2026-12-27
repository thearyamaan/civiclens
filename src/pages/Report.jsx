import { useRef, useState } from "react";
import { db } from "../firebase";
import { AI_ENABLED, CATEGORIES, DEPARTMENTS, SEVERITIES, classifyFromKeywords, classifyWithAI } from "../gemini";
import { collection, addDoc } from "firebase/firestore";
import { useNavigate } from "react-router-dom";

const CATEGORY_ICONS = {
  Pothole: "🕳️",
  Streetlight: "💡",
  "Water Leakage": "💧",
  Garbage: "🗑️",
  Sewage: "🚰",
  "Road Damage": "🛣️",
  "Tree Hazard": "🌳",
  Other: "📍",
};

function resizeImage(file) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const max = 900;
        let w = img.width;
        let h = img.height;

        if (w > max) {
          h = (h * max) / w;
          w = max;
        }
        if (h > max) {
          w = (w * max) / h;
          h = max;
        }

        canvas.width = w;
        canvas.height = h;
        canvas.getContext("2d").drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL("image/jpeg", 0.75));
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  });
}

async function geocodeLocation(location) {
  try {
    const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(
      location
    )}`;
    const res = await fetch(url, {
      headers: {
        Accept: "application/json",
      },
    });
    const data = await res.json();

    if (data && data.length > 0) {
      return {
        latitude: Number(data[0].lat),
        longitude: Number(data[0].lon),
      };
    }

    return { latitude: null, longitude: null };
  } catch {
    return { latitude: null, longitude: null };
  }
}

export default function Report({ user }) {
  const [description, setDescription] = useState("");
  const [location, setLocation] = useState("");
  const [imagePreview, setImagePreview] = useState(null);
  const [imageSmall, setImageSmall] = useState(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [aiResult, setAiResult] = useState(null);
  const [aiFailed, setAiFailed] = useState(false);
  const [edits, setEdits] = useState({});
  const latestRun = useRef(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [geoLoading, setGeoLoading] = useState(false);

  const navigate = useNavigate();

  // The AI's answer if there is one, otherwise keywords from the description. The user's own choices win.
  const suggested = aiResult || classifyFromKeywords(description);
  const { category, severity, department } = { ...suggested, ...edits };
  const edited = Object.keys(edits).some((field) => edits[field] !== suggested[field]);
  const classifiedBy = edited ? "manual" : aiResult ? "ai" : "keywords";
  const summary = aiResult?.summary || "";
  const recommendedAction = aiResult?.recommendedAction || "";

  const edit = (field) => (e) => setEdits({ ...edits, [field]: e.target.value });

  function clearAnalysis() {
    latestRun.current += 1; // ignore any answer still on its way
    setAnalyzing(false);
    setAiResult(null);
    setAiFailed(false);
    setEdits({});
  }

  async function runAnalysis(imageData, desc) {
    clearAnalysis();
    const run = latestRun.current;
    setAnalyzing(true);
    const result = await classifyWithAI(imageData, desc);
    if (run !== latestRun.current) return; // the photo was removed or replaced meanwhile
    setAiResult(result);
    setAiFailed(!result);
    setAnalyzing(false);
  }

  async function handleImage(e) {
    const file = e.target.files[0];
    if (!file) return;

    const resized = await resizeImage(file);
    setImagePreview(resized);
    setImageSmall(resized);

    await runAnalysis(resized, description);
  }

  async function handleUseCurrentLocation() {
    if (!navigator.geolocation) {
      setError("Geolocation is not supported on this device");
      return;
    }

    setGeoLoading(true);
    setError("");

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        setLocation(`${lat.toFixed(6)}, ${lng.toFixed(6)}`);
        setGeoLoading(false);
      },
      () => {
        setError("Could not access your current location");
        setGeoLoading(false);
      }
    );
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!location) return setError("Please enter a location");

    setSubmitting(true);
    setError("");

    try {
      const geo = await geocodeLocation(location);

      await addDoc(collection(db, "issues"), {
        description,
        location,
        imageBase64: imageSmall || null,
        category,
        severity,
        department,
        summary: summary || description,
        recommendedAction,
        classifiedBy,
        status: "Open",
        votes: 0,
        voters: [],
        reportedBy: user.uid,
        reportedByName: user.displayName || user.email,
        latitude: geo.latitude,
        longitude: geo.longitude,
        createdAt: new Date(),
      });

      navigate("/");
    } catch (err) {
      setError("Failed to submit: " + err.message);
    }

    setSubmitting(false);
  }

  const sevColor = {
    Low: "var(--green)",
    Medium: "var(--yellow)",
    High: "var(--orange)",
    Critical: "var(--red)",
  };

  return (
    <div className="page">
      <div className="container" style={{ maxWidth: 660, margin: "0 auto" }}>
        <div style={{ marginBottom: "2rem" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.5rem" }}>
            <div style={{ width: 8, height: 8, borderRadius: "50%", background: "var(--teal)" }} />
            <span
              style={{
                fontSize: "0.75rem",
                color: "var(--teal)",
                fontWeight: 600,
                letterSpacing: "0.1em",
                textTransform: "uppercase",
              }}
            >
              New Report
            </span>
          </div>
          <h2 className="display" style={{ fontSize: "1.8rem", fontWeight: 700 }}>
            Report a Community Issue
          </h2>
          <p style={{ color: "var(--text-dim)", fontSize: "0.9rem", marginTop: "0.4rem" }}>
            Upload a photo and the app can classify it, then save coordinates for the map.
          </p>
        </div>

        {error && (
          <div
            style={{
              background: "var(--red-dim)",
              border: "1px solid var(--red)",
              borderRadius: 10,
              padding: "0.75rem 1rem",
              marginBottom: "1.25rem",
              color: "var(--red)",
              fontSize: "0.88rem",
            }}
          >
            ⚠️ {error}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
          <div className="card">
            <label
              style={{
                display: "block",
                fontSize: "0.82rem",
                color: "var(--text-dim)",
                fontWeight: 600,
                marginBottom: "0.75rem",
                textTransform: "uppercase",
                letterSpacing: "0.06em",
              }}
            >
              📷 Photo
            </label>

            {!imagePreview ? (
              <label
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  border: "2px dashed var(--border2)",
                  borderRadius: 12,
                  padding: "2.5rem",
                  cursor: "pointer",
                  transition: "border-color 0.2s, background 0.2s",
                  background: "var(--surface2)",
                }}
              >
                <div style={{ fontSize: "2.5rem", marginBottom: "0.75rem" }}>📸</div>
                <div style={{ color: "var(--text-dim)", fontWeight: 600, marginBottom: "0.25rem" }}>
                  Click to upload a photo
                </div>
                <div style={{ color: "var(--text-muted)", fontSize: "0.8rem" }}>JPG, PNG up to 10MB</div>
                {AI_ENABLED && (
                  <div style={{ color: "var(--text-muted)", fontSize: "0.8rem", marginTop: "0.25rem", textAlign: "center" }}>
                    Your photo and description are sent to Google Gemini to suggest the details
                  </div>
                )}
                <input type="file" accept="image/*" onChange={handleImage} style={{ display: "none" }} />
              </label>
            ) : (
              <div style={{ position: "relative" }}>
                <img
                  src={imagePreview}
                  alt="preview"
                  style={{ width: "100%", borderRadius: 10, maxHeight: 240, objectFit: "cover" }}
                />
                <button
                  type="button"
                  onClick={() => {
                    setImagePreview(null);
                    setImageSmall(null);
                    clearAnalysis();
                  }}
                  style={{
                    position: "absolute",
                    top: 8,
                    right: 8,
                    background: "#00000088",
                    color: "white",
                    border: "none",
                    borderRadius: 6,
                    padding: "0.3rem 0.6rem",
                    cursor: "pointer",
                    fontSize: "0.8rem",
                  }}
                >
                  ✕ Remove
                </button>
              </div>
            )}
          </div>

          <div className="card">
            <label
              style={{
                display: "block",
                fontSize: "0.82rem",
                color: "var(--text-dim)",
                fontWeight: 600,
                marginBottom: "0.75rem",
                textTransform: "uppercase",
                letterSpacing: "0.06em",
              }}
            >
              📝 Description
            </label>
            <textarea
              rows={3}
              placeholder="Describe what you see..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              required
              style={{ resize: "vertical" }}
            />
            {imageSmall && (
              <button
                type="button"
                className="btn btn-secondary"
                style={{ marginTop: "0.75rem" }}
                disabled={analyzing}
                onClick={() => runAnalysis(imageSmall, description)}
              >
                {analyzing ? "Analyzing..." : "🔄 Re-analyze with this description"}
              </button>
            )}
          </div>

          <div className="card">
            <label
              style={{
                display: "block",
                fontSize: "0.82rem",
                color: "var(--text-dim)",
                fontWeight: 600,
                marginBottom: "0.75rem",
                textTransform: "uppercase",
                letterSpacing: "0.06em",
              }}
            >
              📍 Location
            </label>

            <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap" }}>
              <input
                type="text"
                placeholder="e.g. MG Road, near SBI ATM, Sector 12"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                required
                style={{ flex: 1 }}
              />
              <button
                type="button"
                className="btn btn-secondary"
                onClick={handleUseCurrentLocation}
                disabled={geoLoading}
              >
                {geoLoading ? "Locating..." : "Use Current Location"}
              </button>
            </div>
          </div>

          {analyzing && (
            <div
              className="card"
              style={{
                borderColor: "var(--teal)",
                background: "var(--teal-dim)",
                textAlign: "center",
                padding: "1.5rem",
              }}
            >
              <div style={{ fontSize: "1.5rem", marginBottom: "0.5rem" }}>🤖</div>
              <div style={{ color: "var(--teal)", fontWeight: 600 }} className="pulse">
                AI is looking at your photo...
              </div>
            </div>
          )}

          {!analyzing && (
            <div className="card card-glow fade-up">
              <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "1.25rem" }}>
                <span style={{ fontSize: "1.1rem" }}>{aiResult ? "🤖" : "🗂️"}</span>
                <h3 style={{ color: "var(--teal)", fontWeight: 700, fontSize: "0.95rem" }}>
                  {aiResult ? "Suggested by AI. Edit if needed" : "Please check these details"}
                </h3>
              </div>

              {!aiResult && (
                <p style={{ color: "var(--text-dim)", fontSize: "0.85rem", marginBottom: "1rem" }}>
                  {aiFailed
                    ? description.trim()
                      ? "AI is unavailable, so this was sorted from your description. Change anything that's wrong."
                      : "AI is unavailable. Add a description and this will be sorted from it, or choose below."
                    : "These come from words in your description. Add a photo to get an AI suggestion, or change anything that's wrong."}
                </p>
              )}

              {summary && (
                <div
                  style={{
                    background: "var(--surface2)",
                    borderRadius: 10,
                    padding: "0.75rem 1rem",
                    marginBottom: "1rem",
                    fontSize: "0.9rem",
                    color: "var(--text-dim)",
                  }}
                >
                  {summary}
                </div>
              )}

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem", marginBottom: "0.75rem" }}>
                <div>
                  <label style={{ display: "block", fontSize: "0.75rem", color: "var(--text-muted)", marginBottom: "0.4rem" }}>
                    Category
                  </label>
                  <select value={category} onChange={edit("category")}>
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {CATEGORY_ICONS[c]} {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label style={{ display: "block", fontSize: "0.75rem", color: "var(--text-muted)", marginBottom: "0.4rem" }}>
                    Severity
                  </label>
                  <select
                    value={severity}
                    onChange={edit("severity")}
                    style={{ borderColor: sevColor[severity], color: sevColor[severity] }}
                  >
                    {SEVERITIES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label style={{ display: "block", fontSize: "0.75rem", color: "var(--text-muted)", marginBottom: "0.4rem" }}>
                  Department
                </label>
                <select value={department} onChange={edit("department")}>
                  {DEPARTMENTS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>

              {recommendedAction && (
                <div
                  style={{
                    marginTop: "0.75rem",
                    background: "var(--teal-dim)",
                    border: "1px solid var(--teal-mid)",
                    borderRadius: 10,
                    padding: "0.65rem 1rem",
                  }}
                >
                  <span style={{ color: "var(--teal)", fontSize: "0.85rem" }}>💡 {recommendedAction}</span>
                </div>
              )}
            </div>
          )}

          <button
            className="btn btn-primary"
            type="submit"
            disabled={submitting || analyzing}
            style={{ width: "100%", justifyContent: "center", padding: "0.9rem", fontSize: "1rem", borderRadius: 12 }}
          >
            {submitting ? "Submitting..." : "Submit Report"}
          </button>
        </form>
      </div>
    </div>
  );
}