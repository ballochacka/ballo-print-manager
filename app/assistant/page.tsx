"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

type Mode = "etiquette" | "maillot";

function n(v: any) {
  return Number(String(v).replace(",", ".")) || 0;
}

function parseNombre(texte: string, cles: string[]): number | null {
  const t = texte.toLowerCase();
  for (const cle of cles) {
    const re = new RegExp(cle + "[\\s:]*([0-9]+(?:[.,][0-9]+)?)", "i");
    const m = t.match(re);
    if (m) return n(m[1]);
  }
  return null;
}

function parseClient(texte: string): string {
  const t = texte.toLowerCase();
  const m =
    t.match(/client[\s:]+([a-z0-9àâäéèêëïîôùûüç\s-]{2,40})/i) ||
    t.match(/pour[\s:]+([a-z0-9àâäéèêëïîôùûüç\s-]{2,40})/i);
  if (!m) return "";
  return m[1]
    .replace(/\b(quantite|quantité|largeur|hauteur|prix|maillot|etiquette|étiquette)\b.*$/i, "")
    .trim()
    .replace(/\s+/g, " ");
}

export default function AssistantPage() {
  const [listening, setListening] = useState(false);
  const [texte, setTexte] = useState("");
  const [mode, setMode] = useState<Mode>("etiquette");
  const [msg, setMsg] = useState("");
  const [saving, setSaving] = useState(false);
  const [supported, setSupported] = useState(true);
  const recogRef = useRef<any>(null);

  useEffect(() => {
    const SR =
      typeof window !== "undefined"
        ? (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
        : null;
    if (!SR) {
      setSupported(false);
      return;
    }
    const r = new SR();
    r.lang = "fr-FR";
    r.continuous = false;
    r.interimResults = true;

    r.onresult = (event: any) => {
      let final = "";
      let interim = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const t = event.results[i][0].transcript;
        if (event.results[i].isFinal) final += t;
        else interim += t;
      }
      if (final) setTexte((prev) => (prev ? prev + " " + final : final).trim());
      else if (interim) setTexte((prev) => prev); // garde le final, interim affiché via setMsg
      if (interim) setMsg("J'ecoute : " + interim);
    };

    r.onerror = (e: any) => {
      setListening(false);
      setMsg("Erreur micro : " + (e.error || "inconnue"));
    };

    r.onend = () => {
      setListening(false);
      setMsg((m) => (m.startsWith("J'ecoute") ? "Termine. Verifie le texte puis Enregistrer." : m));
    };

    recogRef.current = r;
  }, []);

  const start = () => {
    setMsg("");
    if (!recogRef.current) {
      setMsg("Micro non supporté. Utilise Chrome.");
      return;
    }
    try {
      setListening(true);
      setMsg("Parle maintenant...");
      recogRef.current.start();
    } catch {
      setMsg("Impossible de demarrer le micro.");
      setListening(false);
    }
  };

  const stop = () => {
    try {
      recogRef.current?.stop();
    } catch {}
    setListening(false);
  };

  const enregistrer = async () => {
    const t = texte.trim();
    if (!t) {
      setMsg("Aucun texte. Appuie sur le micro et parle.");
      return;
    }

    const {
      data: { session },
    } = await supabase.auth.getSession();
    const user = session?.user;
    if (!user) {
      setMsg("Session expiree. Reconnecte-toi.");
      return;
    }

    setSaving(true);
    setMsg("Enregistrement...");

    try {
      if (mode === "etiquette") {
        const client = parseClient(t) || "Client vocal";
        const quantite = parseNombre(t, ["quantite", "quantité", "qte", "pièces", "pieces"]) || 1;
        const largeur = parseNombre(t, ["largeur", "large"]) || 0;
        const hauteur = parseNombre(t, ["hauteur", "haut"]) || 0;
        const prix = parseNombre(t, ["prix", "montant", "francs", "fcfa"]) || 0;
        const encre = parseNombre(t, ["encre"]) || 0;

        // Calcul simple matiere (autocollant par defaut)
        const m2 = quantite > 0 && largeur > 0 && hauteur > 0 ? (quantite * largeur * hauteur) / 10000 : 0;
        const coutMatiere = Math.round(m2 * (35000 / (50 * 1.07)));
        const benef = prix - coutMatiere;

        const { error } = await supabase.from("etiquettes").insert([
          {
            client,
            quantite,
            largeur,
            hauteur,
            prix_m2: 4500,
            type_support: "autocollant",
            m2,
            cout_matiere: coutMatiere,
            cout_encre: encre,
            cout_fabricant: coutMatiere,
            prix_entreprise: coutMatiere,
            prix_client: prix,
            montant_client: prix,
            montant: prix,
            total: prix,
            benefice: benef,
            owner_id: user.id,
            date: new Date().toISOString().slice(0, 10),
          },
        ]);

        if (error) throw new Error(error.message);
        setMsg(
          "Etiquette enregistree : " +
            client +
            " | " +
            quantite +
            " pcs | " +
            largeur +
            "x" +
            hauteur +
            " | prix " +
            prix +
            " F | benef " +
            benef +
            " F"
        );
        setTexte("");
      } else {
        const client = parseClient(t) || "Client vocal";
        const quantite = parseNombre(t, ["quantite", "quantité", "qte"]) || 1;
        const prix = parseNombre(t, ["prix", "montant", "francs", "fcfa", "personnalisation"]) || 0;
        const achat = parseNombre(t, ["achat", "cout", "coût"]) || 0;
        const benef = prix - achat;

        const { error } = await supabase.from("maillots").insert([
          {
            client,
            quantite,
            montant: prix,
            total: prix,
            prix_total: prix,
            prix_vente: prix,
            prix_achat: achat,
            benefice: benef,
            owner_id: user.id,
            date: new Date().toISOString().slice(0, 10),
          },
        ]);

        if (error) throw new Error(error.message);
        setMsg(
          "Maillot enregistre : " +
            client +
            " | qte " +
            quantite +
            " | prix " +
            prix +
            " F | benef " +
            benef +
            " F"
        );
        setTexte("");
      }
    } catch (e: any) {
      setMsg("Erreur : " + (e.message || String(e)));
    }

    setSaving(false);
  };

  return (
    <div style={{ color: "#0f172a", background: "#f8fafc", minHeight: "100%" }}>
      <header
        style={{
          background: "white",
          borderBottom: "1px solid #e5e7eb",
          padding: "12px 16px",
          display: "flex",
          alignItems: "center",
          gap: 12,
        }}
      >
        <Link href="/" style={{ textDecoration: "none", color: "#7c3aed", fontWeight: 700 }}>
          ←
        </Link>
        <div>
          <h2 style={{ margin: 0, fontSize: 18 }}>Assistant vocal</h2>
          <p style={{ margin: "2px 0 0", fontSize: 12, color: "#64748b" }}>
            Micro → texte → enregistrement
          </p>
        </div>
      </header>

      <div style={{ padding: 16, maxWidth: 520, margin: "0 auto" }}>
        {!supported && (
          <div
            style={{
              background: "#fef3c7",
              border: "1px solid #fcd34d",
              borderRadius: 12,
              padding: 12,
              marginBottom: 16,
              fontSize: 13,
            }}
          >
            Le micro ne marche pas sur ce navigateur. Ouvre l app dans <b>Chrome</b>.
          </div>
        )}

        <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
          <button
            type="button"
            onClick={() => setMode("etiquette")}
            style={{
              flex: 1,
              padding: "10px",
              borderRadius: 10,
              border: mode === "etiquette" ? "2px solid #7c3aed" : "1px solid #e5e7eb",
              background: mode === "etiquette" ? "#f5f3ff" : "white",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            Etiquette
          </button>
          <button
            type="button"
            onClick={() => setMode("maillot")}
            style={{
              flex: 1,
              padding: "10px",
              borderRadius: 10,
              border: mode === "maillot" ? "2px solid #7c3aed" : "1px solid #e5e7eb",
              background: mode === "maillot" ? "#f5f3ff" : "white",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            Maillot
          </button>
        </div>

        <div style={{ textAlign: "center", margin: "24px 0" }}>
          <button
            type="button"
            onClick={listening ? stop : start}
            style={{
              width: 96,
              height: 96,
              borderRadius: "50%",
              border: "none",
              background: listening ? "#dc2626" : "#7c3aed",
              color: "white",
              fontSize: 32,
              cursor: "pointer",
              boxShadow: "0 8px 24px rgba(124,58,237,0.35)",
            }}
          >
            {listening ? "⏹" : "🎤"}
          </button>
          <p style={{ marginTop: 12, fontSize: 13, color: "#64748b" }}>
            {listening ? "Ecoute en cours... (re-clique pour arreter)" : "Appuie et parle"}
          </p>
        </div>

        <label style={{ fontSize: 12, color: "#64748b", fontWeight: 600 }}>Texte reconnu</label>
        <textarea
          value={texte}
          onChange={(e) => setTexte(e.target.value)}
          rows={4}
          placeholder={
            mode === "etiquette"
              ? "Exemple: client Ballo quantite 50 largeur 3 hauteur 5 prix 1500 encre 100"
              : "Exemple: client Ballo quantite 2 prix 4000 achat 2000"
          }
          style={{
            width: "100%",
            marginTop: 6,
            padding: 12,
            borderRadius: 12,
            border: "1px solid #e5e7eb",
            fontSize: 14,
            boxSizing: "border-box",
            resize: "vertical",
          }}
        />

        <button
          type="button"
          onClick={enregistrer}
          disabled={saving}
          style={{
            width: "100%",
            marginTop: 12,
            padding: "14px",
            borderRadius: 12,
            border: "none",
            background: "#7c3aed",
            color: "white",
            fontWeight: 800,
            fontSize: 15,
            cursor: "pointer",
            opacity: saving ? 0.6 : 1,
          }}
        >
          {saving ? "..." : "Enregistrer dans " + (mode === "etiquette" ? "Etiquettes" : "Maillots")}
        </button>

        {msg && (
          <div
            style={{
              marginTop: 14,
              padding: 12,
              borderRadius: 12,
              background: msg.startsWith("Erreur") ? "#fef2f2" : "#ecfdf5",
              color: msg.startsWith("Erreur") ? "#b91c1c" : "#065f46",
              fontSize: 13,
              fontWeight: 600,
            }}
          >
            {msg}
          </div>
        )}

        <div
          style={{
            marginTop: 20,
            background: "white",
            border: "1px solid #e5e7eb",
            borderRadius: 12,
            padding: 14,
            fontSize: 13,
            color: "#475569",
            lineHeight: 1.55,
          }}
        >
          <b>Comment parler (exemple etiquette)</b>
          <br />
          « Client Ballo quantité 50 largeur 3 hauteur 5 prix 1500 encre 100 »
          <br />
          <br />
          <b>Maillot</b>
          <br />
          « Client Ballo quantité 2 prix 4000 achat 2000 »
          <br />
          <br />
          Tu peux aussi corriger le texte a la main avant Enregistrer.
          <br />
          Utilise <b>Chrome</b> et autorise le micro.
        </div>
      </div>
    </div>
  );
}
