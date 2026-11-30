"use client";

import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";

export default function EtiquettesPage() {
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);

  const [form, setForm] = useState({
    client: "",
    quantite: "1",
    largeur: "",
    hauteur: "",
    prix_m2: "4500",
    prix_client: "",
  });

  // Charger les étiquettes
  const charger = useCallback(async () => {
    setLoading(true);

    const { data, error } = await supabase
      .from("etiquettes")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      alert("Erreur de chargement : " + error.message);
    } else {
      setRows(data || []);
    }

    setLoading(false);
  }, []);

  useEffect(() => {
    void charger();
  }, [charger]);

  // Convertir les nombres
  const nombre = (value: string) =>
    Number(String(value).replace(",", ".")) || 0;

  // Calculer le coût fabricant
  const coutFabricant = () => {
    const q = Math.max(1, nombre(form.quantite));
    const l = nombre(form.largeur);
    const h = nombre(form.hauteur);
    const p = nombre(form.prix_m2) || 4500;

    const surface = (l * h) / 10000;

    return Math.round(q * surface * p);
  };

  // Prix communiqué au client
  const prixClient = () => nombre(form.prix_client);

  // Bénéfice
  const benefice = () => prixClient() - coutFabricant();

  // Enregistrer une étiquette
  const ajouter = async () => {
    if (!form.client.trim()) {
      alert("Client obligatoire");
      return;
    }

    if (!form.largeur || !form.hauteur) {
      alert("Indique la largeur et la hauteur");
      return;
    }

    if (!form.prix_client || prixClient() <= 0) {
      alert("Indique le prix communiqué au client");
      return;
    }

    const {
      data: { session },
      error: sessionError,
    } = await supabase.auth.getSession();

    if (sessionError || !session?.user) {
      alert("Vous devez être connecté pour enregistrer.");
      return;
    }

    const cout = coutFabricant();
    const clientPrix = prixClient();

    const { error } = await supabase
      .from("etiquettes")
      .insert([
        {
          client: form.client.trim(),
          quantite: Math.max(1, nombre(form.quantite)),
          largeur: nombre(form.largeur),
          hauteur: nombre(form.hauteur),
          prix_m2: nombre(form.prix_m2) || 4500,
          cout_fabricant: cout,
          prix_client: clientPrix,
          benefice: clientPrix - cout,
          total: clientPrix,
          owner_id: session.user.id,
        },
      ]);

    if (error) {
      alert("Erreur : " + error.message);
      return;
    }

    alert("Étiquette enregistrée avec succès !");

    setForm({
      client: "",
      quantite: "1",
      largeur: "",
      hauteur: "",
      prix_m2: "4500",
      prix_client: "",
    });

    setShowForm(false);
    await charger();
  };

  // Supprimer une étiquette
  const supprimer = async (id: string | number) => {
    const confirmation = window.confirm(
      "Voulez-vous vraiment supprimer cette étiquette ?"
    );

    if (!confirmation) return;

    const { error } = await supabase
      .from("etiquettes")
      .delete()
      .eq("id", id);

    if (error) {
      alert("Erreur de suppression : " + error.message);
      return;
    }

    alert("Étiquette supprimée.");
    await charger();
  };

  const fcfa = (value: number) =>
    Number(value || 0).toLocaleString("fr-FR") + " FCFA";

  return (
    <div
      style={{
        color: "#0f172a",
        background: "#f8fafc",
        minHeight: "100%",
      }}
    >
      {/* EN-TÊTE */}
      <header style={headerStyle}>
        <h2 style={{ margin: 0, fontSize: 18 }}>Étiquettes</h2>

        <button
          onClick={() => setShowForm(!showForm)}
          style={btnPrimary}
        >
          + Nouvelle
        </button>
      </header>

      <div style={{ padding: 16 }}>

        {/* FORMULAIRE */}
        {showForm && (
          <div style={cardStyle}>
            <h3 style={{ marginTop: 0 }}>
              Nouvelle commande d'étiquettes
            </h3>

            <div style={gridStyle}>
              <input
                placeholder="Nom du client"
                value={form.client}
                onChange={(e) =>
                  setForm({ ...form, client: e.target.value })
                }
                style={inputStyle}
              />

              <input
                type="number"
                min="1"
                placeholder="Quantité"
                value={form.quantite}
                onChange={(e) =>
                  setForm({ ...form, quantite: e.target.value })
                }
                style={inputStyle}
              />

              <input
                type="text"
                placeholder="Largeur (cm)"
                value={form.largeur}
                onChange={(e) =>
                  setForm({ ...form, largeur: e.target.value })
                }
                style={inputStyle}
              />

              <input
                type="text"
                placeholder="Hauteur (cm)"
                value={form.hauteur}
                onChange={(e) =>
                  setForm({ ...form, hauteur: e.target.value })
                }
                style={inputStyle}
              />

              <input
                type="number"
                min="0"
                placeholder="Prix fabricant / m²"
                value={form.prix_m2}
                onChange={(e) =>
                  setForm({ ...form, prix_m2: e.target.value })
                }
                style={inputStyle}
              />

              <input
                type="number"
                min="0"
                placeholder="Prix communiqué au client"
                value={form.prix_client}
                onChange={(e) =>
                  setForm({ ...form, prix_client: e.target.value })
                }
                style={inputStyle}
              />
            </div>

            {/* CALCULS AUTOMATIQUES */}
            <div style={gridStyle}>
              <div style={costCard}>
                <div style={smallLabel}>Coût fabricant</div>
                <strong style={{ color: "#ea580c" }}>
                  {fcfa(coutFabricant())}
                </strong>
              </div>

              <div style={priceCard}>
                <div style={smallLabel}>Prix client</div>
                <strong style={{ color: "#2563eb" }}>
                  {fcfa(prixClient())}
                </strong>
              </div>

              <div style={benefitCard}>
                <div style={smallLabel}>Mon bénéfice</div>
                <strong
                  style={{
                    color:
                      benefice() >= 0 ? "#059669" : "#dc2626",
                  }}
                >
                  {fcfa(benefice())}
                </strong>
              </div>
            </div>

            <p>
              Quantité : <strong>{nombre(form.quantite) || 1}</strong>
            </p>

            <div style={{ display: "flex", gap: 8 }}>
              <button onClick={ajouter} style={btnPrimary}>
                Enregistrer
              </button>

              <button
                onClick={() => setShowForm(false)}
                style={btnGray}
              >
                Annuler
              </button>
            </div>
          </div>
        )}

        {/* LISTE DES ÉTIQUETTES */}
        <div style={tableCard}>
          {loading ? (
            <div style={{ padding: 24, textAlign: "center" }}>
              Chargement...
            </div>
          ) : rows.length === 0 ? (
            <div
              style={{
                padding: 24,
                textAlign: "center",
                color: "#6b7280",
              }}
            >
              Aucune étiquette enregistrée.
            </div>
          ) : (
            <div style={{ overflowX: "auto" }}>
              <table
                style={{
                  width: "100%",
                  borderCollapse: "collapse",
                  fontSize: 13,
                  minWidth: 850,
                }}
              >
                <thead>
                  <tr style={{ background: "#f9fafb" }}>
                    <th style={th}>Client</th>
                    <th style={th}>Qté</th>
                    <th style={th}>Taille</th>
                    <th style={th}>Coût fabricant</th>
                    <th style={th}>Prix client</th>
                    <th style={th}>Bénéfice</th>
                    <th style={th}>Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {rows.map((r) => (
                    <tr
                      key={r.id}
                      style={{ borderTop: "1px solid #f3f4f6" }}
                    >
                      <td style={td}>
                        <strong>{r.client}</strong>
                      </td>

                      <td style={td}>{r.quantite}</td>

                      <td style={td}>
                        {r.largeur} × {r.hauteur} cm
                      </td>

                      <td style={{ ...td, color: "#ea580c" }}>
                        {fcfa(r.cout_fabricant)}
                      </td>

                      <td
                        style={{
                          ...td,
                          color: "#2563eb",
                          fontWeight: 600,
                        }}
                      >
                        {fcfa(r.prix_client ?? r.total)}
                      </td>

                      <td
                        style={{
                          ...td,
                          color:
                            Number(r.benefice) >= 0
                              ? "#059669"
                              : "#dc2626",
                          fontWeight: 700,
                        }}
                      >
                        {fcfa(r.benefice)}
                      </td>

                      <td style={td}>
                        <button
                          onClick={() => supprimer(r.id)}
                          style={btnDanger}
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

// STYLES

const headerStyle: React.CSSProperties = {
  background: "white",
  borderBottom: "1px solid #e5e7eb",
  padding: "12px 16px",
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  gap: 8,
  flexWrap: "wrap",
};

const cardStyle: React.CSSProperties = {
  marginBottom: 16,
  background: "white",
  border: "1px solid #e5e7eb",
  borderRadius: 12,
  padding: 16,
};

const gridStyle: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
  gap: 10,
  marginBottom: 14,
};

const inputStyle: React.CSSProperties = {
  width: "100%",
  padding: "10px 12px",
  borderRadius: 8,
  border: "1px solid #d1d5db",
  boxSizing: "border-box",
};

const btnPrimary: React.CSSProperties = {
  background: "#7c3aed",
  color: "white",
  border: "none",
  borderRadius: 8,
  padding: "8px 14px",
  cursor: "pointer",
};

const btnGray: React.CSSProperties = {
  background: "#f3f4f6",
  border: "none",
  borderRadius: 8,
  padding: "8px 14px",
  cursor: "pointer",
};

const btnDanger: React.CSSProperties = {
  background: "#fee2e2",
  color: "#dc2626",
  border: "none",
  borderRadius: 6,
  padding: "6px 10px",
  cursor: "pointer",
};

const tableCard: React.CSSProperties = {
  background: "white",
  border: "1px solid #e5e7eb",
  borderRadius: 12,
  overflow: "hidden",
};

const smallLabel: React.CSSProperties = {
  fontSize: 12,
  color: "#64748b",
  marginBottom: 6,
};

const costCard: React.CSSProperties = {
  background: "#fff7ed",
  borderRadius: 10,
  padding: 12,
};

const priceCard: React.CSSProperties = {
  background: "#eff6ff",
  borderRadius: 10,
  padding: 12,
};

const benefitCard: React.CSSProperties = {
  background: "#ecfdf5",
  borderRadius: 10,
  padding: 12,
};

const th: React.CSSProperties = {
  padding: "12px",
  fontSize: 12,
  color: "#6b7280",
  textAlign: "left",
  whiteSpace: "nowrap",
};

const td: React.CSSProperties = {
  padding: "12px",
  whiteSpace: "nowrap",
};
