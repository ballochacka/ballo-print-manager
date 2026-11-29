"use client";

import { useState, useEffect, useMemo } from "react";
import { supabase } from "@/lib/supabase";

const ROULEAUX = {
  autocollant: {
    label: "Autocollant",
    prixRouleau: 35000,
    longueurM: 50,
    largeurM: 1.07,
    prixVenteM2: 4500,
  },
  bache: {
    label: "Bache",
    prixRouleau: 40000,
    longueurM: 50,
    largeurM: 1.07,
    prixVenteM2: 5000,
  },
} as const;

type TypeSupport = keyof typeof ROULEAUX;

function n(v: any) {
  return Number(String(v).replace(",", ".")) || 0;
}

export default function EtiquettesPage() {
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [typeSupport, setTypeSupport] = useState<TypeSupport>("autocollant");
  const [form, setForm] = useState({
    client: "",
    quantite: "1",
    largeur: "",
    hauteur: "",
    prix_client: "",
    cout_encre: "0",
  });

  const cfg = ROULEAUX[typeSupport];
  const surfaceRouleau = cfg.longueurM * cfg.largeurM;
  const coutParM2 = cfg.prixRouleau / surfaceRouleau;

  const charger = async () => {
    setLoading(true);
    const { data } = await supabase
      .from("etiquettes")
      .select("*")
      .order("created_at", { ascending: false });
    setRows(data || []);
    setLoading(false);
  };

  useEffect(() => {
    charger();
  }, []);

  const m2Utilise = useMemo(() => {
    const q = n(form.quantite) || 1;
    const l = n(form.largeur);
    const h = n(form.hauteur);
    return (q * l * h) / 10000;
  }, [form.quantite, form.largeur, form.hauteur]);

  const coutMatiere = useMemo(() => {
    return Math.round(m2Utilise * coutParM2);
  }, [m2Utilise, coutParM2]);

  const coutEncre = n(form.cout_encre);

  const prixSuggere = useMemo(() => {
    return Math.round(m2Utilise * cfg.prixVenteM2);
  }, [m2Utilise, cfg.prixVenteM2]);

  const prixClient = n(form.prix_client) || prixSuggere;
  // Benefice = client - matiere UNIQUEMENT (encre non deduite)
  const benefice = prixClient - coutMatiere;

  const benefRouleauComplet = Math.round(
    surfaceRouleau * cfg.prixVenteM2 - cfg.prixRouleau
  );

  const ajouter = async () => {
    if (!form.client.trim()) {
      alert("Client obligatoire");
      return;
    }
    if (!form.largeur || !form.hauteur) {
      alert("Indique largeur et hauteur (cm)");
      return;
    }

    const {
      data: { session },
    } = await supabase.auth.getSession();
    const user = session?.user;
    if (!user) {
      alert("Session expiree. Reconnecte-toi.");
      window.location.href = "/login";
      return;
    }

    const clientPrix = n(form.prix_client) || prixSuggere;
    const encre = n(form.cout_encre);
    const benef = clientPrix - coutMatiere; // PAS d'encre ici

    const { error } = await supabase.from("etiquettes").insert([
      {
        client: form.client.trim(),
        quantite: n(form.quantite) || 1,
        largeur: n(form.largeur),
        hauteur: n(form.hauteur),
        prix_m2: cfg.prixVenteM2,
        type_support: typeSupport,
        m2: Math.round(m2Utilise * 10000) / 10000,
        cout_matiere: coutMatiere,
        cout_encre: encre, // suivi seulement
        cout_fabricant: coutMatiere,
        prix_entreprise: coutMatiere,
        prix_client: clientPrix,
        montant_client: clientPrix,
        montant: clientPrix,
        total: clientPrix,
        benefice: benef,
        owner_id: user.id,
        date: new Date().toISOString().slice(0, 10),
      },
    ]);

    if (error) {
      alert("Erreur : " + error.message);
      return;
    }

    setForm({
      client: "",
      quantite: "1",
      largeur: "",
      hauteur: "",
      prix_client: "",
      cout_encre: "0",
    });
    setShowForm(false);
    charger();
  };

  const supprimer = async (id: string) => {
    if (!confirm("Supprimer ?")) return;
    await supabase.from("etiquettes").delete().eq("id", id);
    charger();
  };

  return (
    <div style={{ color: "#0f172a", background: "#f8fafc", minHeight: "100%" }}>
      <header
        style={{
          background: "white",
          borderBottom: "1px solid #e5e7eb",
          padding: "12px 16px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 8,
          flexWrap: "wrap",
        }}
      >
        <div>
          <h2 style={{ margin: 0, fontSize: 18 }}>Etiquettes / Bache</h2>
          <p style={{ margin: "4px 0 0", fontSize: 12, color: "#64748b" }}>
            Benefice = client − rouleau · encre = suivi seulement
          </p>
        </div>
        <button
          onClick={() => setShowForm(!showForm)}
          style={{
            background: "#7c3aed",
            color: "white",
            border: "none",
            borderRadius: 8,
            padding: "8px 14px",
            cursor: "pointer",
          }}
        >
          + Nouvelle
        </button>
      </header>

      <div style={{ padding: 16 }}>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
            gap: 12,
            marginBottom: 16,
          }}
        >
          {(Object.keys(ROULEAUX) as TypeSupport[]).map((k) => {
            const r = ROULEAUX[k];
            const surf = r.longueurM * r.largeurM;
            const coutM2 = r.prixRouleau / surf;
            const benefFull = Math.round(surf * r.prixVenteM2 - r.prixRouleau);
            return (
              <div
                key={k}
                style={{
                  background: "white",
                  border: "1px solid #e5e7eb",
                  borderRadius: 12,
                  padding: 14,
                }}
              >
                <div style={{ fontWeight: 700, marginBottom: 6 }}>{r.label}</div>
                <div style={{ fontSize: 12, color: "#64748b", lineHeight: 1.5 }}>
                  Rouleau : {r.prixRouleau.toLocaleString("fr-FR")} F
                  <br />
                  {r.longueurM} m × {r.largeurM} m = {surf.toFixed(2)} m²
                  <br />
                  Cout / m² : \~{Math.round(coutM2).toLocaleString("fr-FR")} F
                  <br />
                  Vente / m² : {r.prixVenteM2.toLocaleString("fr-FR")} F
                  <br />
                  <strong style={{ color: "#059669" }}>
                    Benef. rouleau complet : {benefFull.toLocaleString("fr-FR")} F
                  </strong>
                </div>
              </div>
            );
          })}
        </div>

        {showForm && (
          <div
            style={{
              marginBottom: 16,
              background: "white",
              border: "1px solid #e5e7eb",
              borderRadius: 12,
              padding: 16,
            }}
          >
            <div style={{ display: "flex", gap: 8, marginBottom: 12, flexWrap: "wrap" }}>
              {(Object.keys(ROULEAUX) as TypeSupport[]).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setTypeSupport(k)}
                  style={{
                    padding: "8px 14px",
                    borderRadius: 8,
                    border: typeSupport === k ? "2px solid #7c3aed" : "1px solid #e5e7eb",
                    background: typeSupport === k ? "#f5f3ff" : "white",
                    cursor: "pointer",
                    fontWeight: typeSupport === k ? 700 : 500,
                    fontSize: 13,
                  }}
                >
                  {ROULEAUX[k].label}
                </button>
              ))}
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
                gap: 10,
              }}
            >
              <input
                placeholder="Client"
                value={form.client}
                onChange={(e) => setForm({ ...form, client: e.target.value })}
                style={inputStyle}
              />
              <input
                type="number"
                min="1"
                placeholder="Quantite"
                value={form.quantite}
                onChange={(e) => setForm({ ...form, quantite: e.target.value })}
                style={inputStyle}
              />
              <input
                type="text"
                placeholder="Largeur (cm)"
                value={form.largeur}
                onChange={(e) => setForm({ ...form, largeur: e.target.value })}
                style={inputStyle}
              />
              <input
                type="text"
                placeholder="Hauteur (cm)"
                value={form.hauteur}
                onChange={(e) => setForm({ ...form, hauteur: e.target.value })}
                style={inputStyle}
              />
              <input
                type="number"
                min="0"
                placeholder="Encre consommee (ex: 1000) — suivi"
                value={form.cout_encre}
                onChange={(e) => setForm({ ...form, cout_encre: e.target.value })}
                style={inputStyle}
              />
              <input
                type="number"
                placeholder={
                  "Prix client (suggere " + prixSuggere.toLocaleString("fr-FR") + ")"
                }
                value={form.prix_client}
                onChange={(e) => setForm({ ...form, prix_client: e.target.value })}
                style={inputStyle}
              />
            </div>

            <div
              style={{
                marginTop: 14,
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))",
                gap: 10,
              }}
            >
              <div style={{ background: "#f1f5f9", borderRadius: 10, padding: 10 }}>
                <div style={{ fontSize: 12, color: "#475569" }}>Surface</div>
                <div style={{ fontWeight: 700 }}>{m2Utilise.toFixed(4)} m²</div>
              </div>
              <div style={{ background: "#fff7ed", borderRadius: 10, padding: 10 }}>
                <div style={{ fontSize: 12, color: "#9a3412" }}>Cout rouleau</div>
                <div style={{ fontWeight: 700, color: "#ea580c" }}>
                  {coutMatiere.toLocaleString("fr-FR")} F
                </div>
              </div>
              <div style={{ background: "#fdf4ff", borderRadius: 10, padding: 10 }}>
                <div style={{ fontSize: 12, color: "#86198f" }}>Encre (suivi)</div>
                <div style={{ fontWeight: 700, color: "#a21caf" }}>
                  {coutEncre.toLocaleString("fr-FR")} F
                </div>
              </div>
              <div style={{ background: "#eff6ff", borderRadius: 10, padding: 10 }}>
                <div style={{ fontSize: 12, color: "#1e40af" }}>Prix client</div>
                <div style={{ fontWeight: 700, color: "#2563eb" }}>
                  {prixClient.toLocaleString("fr-FR")} F
                </div>
              </div>
              <div style={{ background: "#ecfdf5", borderRadius: 10, padding: 10 }}>
                <div style={{ fontSize: 12, color: "#065f46" }}>Benefice (sans encre)</div>
                <div
                  style={{
                    fontWeight: 800,
                    color: benefice >= 0 ? "#059669" : "#dc2626",
                  }}
                >
                  {benefice.toLocaleString("fr-FR")} F
                </div>
              </div>
            </div>

            <p style={{ fontSize: 12, color: "#64748b", marginTop: 10 }}>
              Benefice = prix client − cout rouleau. L encre est notee pour les rapports, sans
              baisser le benefice. Rouleau complet ≈ {benefRouleauComplet.toLocaleString("fr-FR")}{" "}
              F
            </p>

            <div style={{ display: "flex", gap: 8, marginTop: 14 }}>
              <button
                onClick={ajouter}
                style={{
                  background: "#7c3aed",
                  color: "white",
                  border: "none",
                  borderRadius: 8,
                  padding: "8px 14px",
                  cursor: "pointer",
                }}
              >
                Enregistrer
              </button>
              <button
                onClick={() => setShowForm(false)}
                style={{
                  background: "#f3f4f6",
                  border: "none",
                  borderRadius: 8,
                  padding: "8px 14px",
                  cursor: "pointer",
                }}
              >
                Annuler
              </button>
            </div>
          </div>
        )}

        <div
          style={{
            background: "white",
            border: "1px solid #e5e7eb",
            borderRadius: 12,
            overflow: "hidden",
          }}
        >
          {loading ? (
            <div style={{ padding: 24, textAlign: "center" }}>Chargement...</div>
          ) : rows.length === 0 ? (
            <div style={{ padding: 24, textAlign: "center", color: "#6b7280" }}>
              Aucune etiquette
            </div>
          ) : (
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                <thead>
                  <tr style={{ background: "#f9fafb", textAlign: "left" }}>
                    <th style={th}>Client</th>
                    <th style={th}>Type</th>
                    <th style={th}>Qte</th>
                    <th style={th}>Taille</th>
                    <th style={th}>Cout rouleau</th>
                    <th style={th}>Encre</th>
                    <th style={th}>Prix client</th>
                    <th style={th}>Benefice</th>
                    <th style={th}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.id} style={{ borderTop: "1px solid #f3f4f6" }}>
                      <td style={td}>
                        <strong>{r.client}</strong>
                      </td>
                      <td style={td}>{r.type_support || "—"}</td>
                      <td style={td}>{r.quantite}</td>
                      <td style={td}>
                        {r.largeur} × {r.hauteur} cm
                      </td>
                      <td style={{ ...td, color: "#ea580c" }}>
                        {(r.cout_matiere ?? r.cout_fabricant ?? 0).toLocaleString("fr-FR")} F
                      </td>
                      <td style={{ ...td, color: "#a21caf" }}>
                        {(r.cout_encre ?? 0).toLocaleString("fr-FR")} F
                      </td>
                      <td style={{ ...td, color: "#2563eb", fontWeight: 600 }}>
                        {(r.prix_client || r.total || 0).toLocaleString("fr-FR")} F
                      </td>
                      <td
                        style={{
                          ...td,
                          color: (r.benefice || 0) >= 0 ? "#059669" : "#dc2626",
                          fontWeight: 700,
                        }}
                      >
                        {(r.benefice || 0).toLocaleString("fr-FR")} F
                      </td>
                      <td style={td}>
                        <button
                          onClick={() => supprimer(r.id)}
                          style={{
                            background: "#fee2e2",
                            color: "#dc2626",
                            border: "none",
                            borderRadius: 6,
                            padding: "4px 8px",
                            cursor: "pointer",
                            fontSize: 11,
                          }}
                        >
                          Supprimer
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

const inputStyle: React.CSSProperties = {
  width: "100%",
  padding: "10px 12px",
  borderRadius: 8,
  border: "1px solid #d1d5db",
  boxSizing: "border-box",
};
const th: React.CSSProperties = { padding: "10px 12px", fontSize: 12, color: "#6b7280" };
const td: React.CSSProperties = { padding: "10px 12px" };
