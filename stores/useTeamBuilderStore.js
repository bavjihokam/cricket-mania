"use client";

import { create } from "zustand";

/**
 * Zustand store for the interactive Fantasy Cricket Team Builder.
 * Tracks selected players, captain/vice-captain, filters, and step state.
 * Final validation is ALWAYS re-verified on the server before saving to MongoDB.
 */
export const useTeamBuilderStore = create((set) => ({
  matchId: null,
  editingTeamId: null,
  teamName: "Team 1",
  selectedIds: [],
  captainId: null,
  viceCaptainId: null,
  step: "SELECT", // "SELECT" | "CAPTAIN"
  activeCategory: "WK",
  searchQuery: "",
  sortBy: "credits_desc", // "credits_desc" | "credits_asc" | "selection_desc" | "points_desc"
  previewOpen: false,

  initBuilder: ({ matchId, editingTeamId = null, teamName = "Team 1", selectedIds = [], captainId = null, viceCaptainId = null }) =>
    set({
      matchId,
      editingTeamId,
      teamName,
      selectedIds: [...selectedIds],
      captainId,
      viceCaptainId,
      step: "SELECT",
      activeCategory: "WK",
      searchQuery: "",
      previewOpen: false,
    }),

  togglePlayer: (playerId) =>
    set((state) => {
      const exists = state.selectedIds.includes(playerId);
      if (exists) {
        return {
          selectedIds: state.selectedIds.filter((id) => id !== playerId),
          captainId: state.captainId === playerId ? null : state.captainId,
          viceCaptainId: state.viceCaptainId === playerId ? null : state.viceCaptainId,
        };
      }
      return { selectedIds: [...state.selectedIds, playerId] };
    }),

  setCaptain: (playerId) =>
    set((state) => ({
      captainId: playerId,
      viceCaptainId: state.viceCaptainId === playerId ? null : state.viceCaptainId,
    })),

  setViceCaptain: (playerId) =>
    set((state) => ({
      viceCaptainId: playerId,
      captainId: state.captainId === playerId ? null : state.captainId,
    })),

  setTeamName: (teamName) => set({ teamName }),
  setStep: (step) => set({ step }),
  setActiveCategory: (activeCategory) => set({ activeCategory }),
  setSearchQuery: (searchQuery) => set({ searchQuery }),
  setSortBy: (sortBy) => set({ sortBy }),
  setPreviewOpen: (previewOpen) => set({ previewOpen }),
  clearSelection: () =>
    set({ selectedIds: [], captainId: null, viceCaptainId: null, step: "SELECT" }),
}));
