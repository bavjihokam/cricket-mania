"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { updateProfileAction } from "@/app/actions/auth";
import { useUIStore } from "@/stores/useUIStore";
import { useLang } from "@/components/common/LangProvider";
import { Loader2, Save } from "lucide-react";

const COLORS = ["#00B86B", "#071B2D", "#0EA5E9", "#F59E0B", "#8B5CF6", "#E5484D"];

export default function ProfileForm({ user }) {
  const router = useRouter();
  const addToast = useUIStore((s) => s.addToast);
  const { tx } = useLang();
  const [form, setForm] = useState({
    displayName: user.displayName || "",
    username: user.username || "",
    mobile: user.mobile || "",
    bio: user.profile?.bio || "",
    favoriteTeam: user.profile?.favoriteTeam || "",
    avatarColor: user.profile?.avatarColor || "#00B86B",
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      const res = await updateProfileAction(form);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      addToast(res.message || tx("Profile updated!", "प्रोफ़ाइल अपडेट हो गई!"), "success");
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="cm-card p-5 space-y-4">
      <h2 className="text-base font-black text-[#071B2D]">
        {tx("Edit Profile Information", "प्रोफ़ाइल जानकारी संपादित करें")}
      </h2>
      {error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-700">
          {error}
        </div>
      )}

      <div className="grid sm:grid-cols-2 gap-3.5">
        <div>
          <label className="cm-label">{tx("Display Name", "डिस्प्ले नाम")}</label>
          <input
            required
            value={form.displayName}
            onChange={(e) => setForm({ ...form, displayName: e.target.value })}
            className="cm-input"
          />
        </div>
        <div>
          <label className="cm-label">{tx("Unique Username", "यूनिक यूज़रनेम")}</label>
          <input
            required
            value={form.username}
            onChange={(e) => setForm({ ...form, username: e.target.value })}
            className="cm-input"
          />
        </div>
      </div>

      <div className="grid sm:grid-cols-2 gap-3.5">
        <div>
          <label className="cm-label">{tx("Mobile Number", "मोबाइल नंबर")}</label>
          <input
            value={form.mobile}
            onChange={(e) => setForm({ ...form, mobile: e.target.value })}
            className="cm-input"
            placeholder="+91 9876543210"
          />
        </div>
        <div>
          <label className="cm-label">{tx("Favorite Cricket Team", "पसंदीदा क्रिकेट टीम")}</label>
          <input
            value={form.favoriteTeam}
            onChange={(e) => setForm({ ...form, favoriteTeam: e.target.value })}
            className="cm-input"
            placeholder={tx("India", "भारत")}
          />
        </div>
      </div>

      <div>
        <label className="cm-label">{tx("Bio", "बायो")}</label>
        <textarea
          rows={3}
          maxLength={220}
          value={form.bio}
          onChange={(e) => setForm({ ...form, bio: e.target.value })}
          className="cm-input"
          placeholder={tx(
            "Tell other players about your fantasy cricket style...",
            "अन्य खिलाड़ियों को अपनी फ़ैंटेसी क्रिकेट शैली के बारे में बताएं..."
          )}
        />
      </div>

      <div>
        <label className="cm-label">{tx("Avatar Accent Color", "अवतार एक्सेंट रंग")}</label>
        <div className="flex items-center gap-2.5">
          {COLORS.map((hex) => (
            <button
              key={hex}
              type="button"
              onClick={() => setForm({ ...form, avatarColor: hex })}
              className={`h-8 w-8 rounded-full border-2 transition ${
                form.avatarColor === hex ? "border-[#071B2D] scale-110 ring-2 ring-[#00B86B]" : "border-white"
              }`}
              style={{ backgroundColor: hex }}
              aria-label={`${tx("Color", "रंग")} ${hex}`}
            />
          ))}
        </div>
      </div>

      <button type="submit" disabled={saving} className="cm-btn-primary">
        {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
        {tx("Save Profile", "प्रोफ़ाइल सेव करें")}
      </button>
    </form>
  );
}
