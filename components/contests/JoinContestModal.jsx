"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { joinContestAction, joinContestMultipleAction } from "@/app/actions/contests";
import { validateCouponAction } from "@/app/actions/dream11";
import { useLang } from "@/components/common/LangProvider";
import { useUIStore } from "@/stores/useUIStore";
import { X, Loader2, Coins, Users, AlertCircle, CheckCircle2, Tag } from "lucide-react";

/**
 * Dream11-grade Contest Entry Modal supporting 1-Tap Multi-Team Join
 * and live Discount Pass / Promo Code redemption.
 */
export default function JoinContestModal({
  contest,
  matchId,
  userTeams = [],
  userCoupons = [],
  existingTeamIdsInContest = [],
  onClose,
}) {
  const router = useRouter();
  const addToast = useUIStore((s) => s.addToast);
  const { tx } = useLang();
  const availableTeams = userTeams.filter((team) => !existingTeamIdsInContest.includes(team._id));
  const remainingUserQuota = Math.max(
    0,
    Number(contest?.maxEntriesPerUser || 1) - existingTeamIdsInContest.length
  );
  const isMulti = remainingUserQuota > 1 && availableTeams.length > 1;

  const [selectedTeamIds, setSelectedTeamIds] = useState(
    availableTeams[0]?._id ? [availableTeams[0]._id] : []
  );
  const [inviteCode, setInviteCode] = useState(contest?.inviteCode || "");
  const [couponCode, setCouponCode] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [checkingCoupon, setCheckingCoupon] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  if (!contest) return null;

  function toggleTeam(tid) {
    if (!isMulti) {
      setSelectedTeamIds([tid]);
      return;
    }
    if (selectedTeamIds.includes(tid)) {
      setSelectedTeamIds(selectedTeamIds.filter((x) => x !== tid));
    } else if (selectedTeamIds.length < remainingUserQuota) {
      setSelectedTeamIds([...selectedTeamIds, tid]);
    } else {
      addToast(
        tx(
          `You can enter at most ${remainingUserQuota} more team(s) in this contest.`,
          `आप इस कॉन्टेस्ट में अधिकतम ${remainingUserQuota} और टीम जोड़ सकते हैं।`
        ),
        "info"
      );
    }
  }

  function selectAllAvailable() {
    setSelectedTeamIds(availableTeams.slice(0, remainingUserQuota).map((team) => team._id));
  }

  const totalEntryCoins = Number(contest.entryCoins || 0) * selectedTeamIds.length;
  const discountVal = appliedCoupon?.discount || 0;
  const netPayable = Math.max(0, totalEntryCoins - discountVal);

  async function handleApplyCoupon(codeOverride) {
    const codeToTry = String(codeOverride ?? couponCode).trim().toUpperCase();
    if (!codeToTry) return;
    setCheckingCoupon(true);
    setError("");
    try {
      const res = await validateCouponAction({
        code: codeToTry,
        scope: "CONTEST",
        amount: Number(contest.entryCoins || 0),
      });
      if (!res.ok) {
        setAppliedCoupon(null);
        setError(res.error || tx("Invalid promo code.", "अमान्य प्रोमो कोड।"));
        return;
      }
      setCouponCode(res.code);
      setAppliedCoupon(res);
      addToast(res.message, "success");
    } finally {
      setCheckingCoupon(false);
    }
  }

  async function handleJoin() {
    if (selectedTeamIds.length === 0) {
      setError(tx("Please select at least one fantasy team.", "कृपया कम से कम एक फ़ैंटेसी टीम चुनें।"));
      return;
    }
    setError("");
    setLoading(true);
    try {
      const activeCode = appliedCoupon?.code || couponCode.trim().toUpperCase();
      const res =
        selectedTeamIds.length === 1
          ? await joinContestAction({
              contestId: contest._id,
              fantasyTeamId: selectedTeamIds[0],
              inviteCode,
              couponCode: activeCode,
            })
          : await joinContestMultipleAction({
              contestId: contest._id,
              fantasyTeamIds: selectedTeamIds,
              inviteCode,
              couponCode: activeCode,
            });

      if (!res.ok) {
        setError(res.error || tx("Unable to join contest.", "कॉन्टेस्ट में जुड़ने में समस्या हुई।"));
        return;
      }
      addToast(res.message || tx("Joined contest!", "कॉन्टेस्ट में सफलतापूर्वक जुड़ गए!"), "success");
      onClose();
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-md w-full shadow-2xl border border-slate-200 overflow-hidden animate-slideUp">
        <div className="bg-[#071B2D] text-white px-5 py-4 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold text-[#00D97E] uppercase">
              {isMulti
                ? tx(
                    `Multi-Team Entry (Up to ${remainingUserQuota})`,
                    `मल्टी-टीम एंट्री (अधिकतम ${remainingUserQuota})`
                  )
                : tx("Confirm Contest Entry", "कॉन्टेस्ट एंट्री की पुष्टि करें")}
            </p>
            <h3 className="text-base font-black">{contest.name}</h3>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3.5 flex items-center justify-between">
            <div className="text-xs">
              <p className="text-slate-500 font-semibold">{tx("Total Entry", "कुल एंट्री फ़ीस")}</p>
              <p className="text-base font-black text-[#071B2D] flex items-center gap-1 mt-0.5">
                {totalEntryCoins === 0
                  ? tx("FREE (₹0)", "फ़्री (₹0)")
                  : `₹${totalEntryCoins.toLocaleString("en-IN")}`}
                {selectedTeamIds.length > 1 && (
                  <span className="text-[11px] font-semibold text-slate-500">
                    ({selectedTeamIds.length} × ₹{contest.entryCoins})
                  </span>
                )}
              </p>
            </div>
            <div className="text-right text-xs">
              <p className="text-slate-500 font-semibold">{tx("Prize Pool", "प्राइज़ पूल")}</p>
              <p className="text-base font-black text-[#009656] mt-0.5">
                {contest.prizePoolCoins > 0
                  ? `₹${contest.prizePoolCoins.toLocaleString("en-IN")}`
                  : tx("Practice", "प्रैक्टिस")}
              </p>
            </div>
          </div>

          {contest.isPrivate && (
            <div>
              <label className="cm-label">
                {tx("Private Contest Invite Code", "प्राइवेट कॉन्टेस्ट इनवाइट कोड")}
              </label>
              <input
                type="text"
                value={inviteCode}
                onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                placeholder={tx("Enter invite code", "इनवाइट कोड दर्ज करें")}
                className="cm-input uppercase font-mono"
              />
            </div>
          )}

          {error && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-700 flex items-start gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {availableTeams.length === 0 || remainingUserQuota === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 p-5 text-center space-y-3">
              <Users className="h-7 w-7 text-slate-400 mx-auto" />
              <p className="text-xs font-bold text-[#071B2D]">
                {userTeams.length === 0
                  ? tx(
                      "You haven't created a Fantasy XI for this match yet.",
                      "आपने अभी तक इस मैच के लिए कोई फ़ैंटेसी XI टीम नहीं बनाई है।"
                    )
                  : remainingUserQuota === 0
                  ? tx(
                      "You have reached the max team entries allowed for this contest.",
                      "आप इस कॉन्टेस्ट की अधिकतम टीम सीमा तक पहुँच चुके हैं।"
                    )
                  : tx(
                      "All your existing teams are already entered in this contest.",
                      "आपकी सभी टीमें पहले से इस कॉन्टेस्ट में जुड़ चुकी हैं।"
                    )}
              </p>
              {remainingUserQuota > 0 && (
                <Link href={`/create-team/${matchId}`} className="cm-btn-primary text-xs">
                  {tx("Create New Fantasy Team", "नई फ़ैंटेसी टीम बनाएं")}
                </Link>
              )}
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="cm-label mb-0">
                  {isMulti
                    ? tx("Select Fantasy Teams", "फ़ैंटेसी टीमें चुनें")
                    : tx("Select Fantasy Team", "फ़ैंटेसी टीम चुनें")}
                </label>
                {isMulti && (
                  <button
                    type="button"
                    onClick={selectAllAvailable}
                    className="text-[11px] font-bold text-[#00B86B] hover:underline"
                  >
                    {tx(
                      `Select All (${Math.min(availableTeams.length, remainingUserQuota)})`,
                      `सभी चुनें (${Math.min(availableTeams.length, remainingUserQuota)})`
                    )}
                  </button>
                )}
              </div>

              <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                {availableTeams.map((team) => {
                  const checked = selectedTeamIds.includes(team._id);
                  return (
                    <label
                      key={team._id}
                      onClick={() => toggleTeam(team._id)}
                      className={`flex items-center justify-between p-3 rounded-xl border cursor-pointer transition ${
                        checked
                          ? "border-[#00B86B] bg-emerald-50/70"
                          : "border-slate-200 hover:bg-slate-50"
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <input
                          type={isMulti ? "checkbox" : "radio"}
                          checked={checked}
                          onChange={() => {}}
                          className="accent-[#00B86B]"
                        />
                        <div>
                          <p className="text-xs font-extrabold text-[#071B2D]">{team.teamName}</p>
                          <p className="text-[11px] text-slate-500">
                            {tx(
                              `11 Players • ${team.creditsUsed} Cr • ${(team.backupIds || []).length} Backups`,
                              `11 खिलाड़ी • ${team.creditsUsed} Cr • ${(team.backupIds || []).length} बैकअप`
                            )}
                          </p>
                        </div>
                      </div>
                      {checked && <CheckCircle2 className="h-4 w-4 text-[#00B86B]" />}
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          {Number(contest.entryCoins || 0) > 0 && (
            <div className="space-y-2 rounded-2xl bg-slate-50 border border-slate-200 p-3">
              <div className="flex items-center justify-between text-[11px] font-bold text-[#071B2D]">
                <span className="inline-flex items-center gap-1">
                  <Tag className="h-3.5 w-3.5 text-[#00B86B]" />{" "}
                  {tx("Promo Code / Discount Pass", "प्रोमो कोड / डिस्काउंट पास")}
                </span>
                <span className="text-[10px] text-slate-500">
                  {tx("Try MEGA25 or HALFENTRY", "MEGA25 या HALFENTRY आज़माएं")}
                </span>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={couponCode}
                  onChange={(e) => {
                    setCouponCode(e.target.value.toUpperCase());
                    if (appliedCoupon) setAppliedCoupon(null);
                  }}
                  placeholder={tx("Enter coupon code", "कूपन कोड दर्ज करें")}
                  className="cm-input text-xs font-mono uppercase py-1.5 flex-1"
                />
                <button
                  type="button"
                  disabled={checkingCoupon || !couponCode.trim()}
                  onClick={() => handleApplyCoupon()}
                  className="cm-btn-secondary py-1.5 px-3 text-xs shrink-0"
                >
                  {checkingCoupon ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : tx("Apply", "लागू करें")}
                </button>
              </div>
              {userCoupons.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {userCoupons.slice(0, 4).map((uc) => (
                    <button
                      key={uc._id}
                      type="button"
                      onClick={() => handleApplyCoupon(uc.code)}
                      className="rounded-full bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 px-2.5 py-0.5 text-[10px] font-black text-emerald-700"
                    >
                      {uc.code} ({uc.title})
                    </button>
                  ))}
                </div>
              )}
              {appliedCoupon && (
                <p className="text-[11px] font-bold text-[#009656]">
                  {tx(
                    `✓ ${appliedCoupon.code} applied — Saving ₹${appliedCoupon.discount}!`,
                    `✓ ${appliedCoupon.code} लागू हुआ — ₹${appliedCoupon.discount} की बचत!`
                  )}
                </p>
              )}
            </div>
          )}

          <p className="text-[10px] text-slate-400">
            {tx(
              "Deducts in Dream11 order: Cash Bonus (up to 25%) → Unutilized Deposit → Winnings. Earn DreamCoins on join!",
              "Dream11 नियम से कटौती: कैश बोनस (25% तक) → जमा राशि → जीत की राशि। जुड़ने पर DreamCoins पाएं!"
            )}
          </p>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button type="button" onClick={onClose} className="cm-btn-outline text-xs">
              {tx("Cancel", "रद्द करें")}
            </button>
            <button
              type="button"
              disabled={loading || selectedTeamIds.length === 0 || remainingUserQuota === 0}
              onClick={handleJoin}
              className="cm-btn-primary text-xs px-5"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              {tx(
                `Join (${selectedTeamIds.length} ${selectedTeamIds.length === 1 ? "Team" : "Teams"} • ₹${netPayable})`,
                `जुड़ें (${selectedTeamIds.length} ${selectedTeamIds.length === 1 ? "टीम" : "टीमें"} • ₹${netPayable})`
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
