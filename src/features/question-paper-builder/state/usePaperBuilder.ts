"use client";

import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import toast from "react-hot-toast";
import {
  useCreateBuilderPaperMutation,
  useSaveBuilderPaperMutation,
} from "@/redux/api/baseApi";
import type { PaperMetadata, QuestionPaperDocument } from "../types/paper.types";
import { computePaperMarksSummary } from "../utils/marks-calculator";
import {
  createInitialBuilderState,
  paperBuilderReducer,
} from "./paperReducer";

export type AutoSaveStatus = "idle" | "saving" | "saved" | "error";

interface UsePaperBuilderOptions {
  initialDocument: QuestionPaperDocument;
  tenantId?: string | null;
  onSavedPaper?: (paperId: string) => void;
}

export function usePaperBuilder({
  initialDocument,
  tenantId,
  onSavedPaper,
}: UsePaperBuilderOptions) {
  const [state, dispatch] = useReducer(
    paperBuilderReducer,
    initialDocument,
    createInitialBuilderState
  );

  const [autoSaveStatus, setAutoSaveStatus] = useState<AutoSaveStatus>("idle");
  const [createPaper, { isLoading: isCreating }] = useCreateBuilderPaperMutation();
  const [savePaper, { isLoading: isPatching }] = useSaveBuilderPaperMutation();

  const stateRef = useRef(state);
  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  const marksSummary = useMemo(
    () => computePaperMarksSummary(state.present),
    [state.present]
  );

  const draftStorageKey = useMemo(() => {
    const paperKey = state.present.metadata.paperId || "unsaved-new";
    return `sms_qpb_draft_${tenantId || "default"}_${paperKey}`;
  }, [tenantId, state.present.metadata.paperId]);

  // Persist local draft mirror on edits for crash/reload recovery
  useEffect(() => {
    if (!state.isDirty || typeof window === "undefined") return;
    try {
      window.localStorage.setItem(draftStorageKey, JSON.stringify(state.present));
    } catch {
      // ignore storage quota errors
    }
  }, [draftStorageKey, state.isDirty, state.present]);

  // Warn user on browser close/navigation if unsaved changes exist
  useEffect(() => {
    if (typeof window === "undefined") return;
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      if (stateRef.current.isDirty) {
        event.preventDefault();
        event.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, []);

  // Keyboard Undo/Redo shortcuts (Ctrl+Z / Ctrl+Y / Ctrl+Shift+Z)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const isInput =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable);
      if (isInput) return;

      const mod = event.ctrlKey || event.metaKey;
      if (!mod) return;

      if (event.key.toLowerCase() === "z" && !event.shiftKey) {
        event.preventDefault();
        dispatch({ type: "UNDO" });
      } else if (
        (event.key.toLowerCase() === "z" && event.shiftKey) ||
        event.key.toLowerCase() === "y"
      ) {
        event.preventDefault();
        dispatch({ type: "REDO" });
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const persistNow = useCallback(
    async (
      overrideStatus?: "DRAFT" | "FINALIZED",
      silent = false,
      metadataOverride?: Partial<PaperMetadata>
    ) => {
      const currentDoc = stateRef.current.present;
      const mergedMetadata: PaperMetadata = {
        ...currentDoc.metadata,
        ...(metadataOverride || {}),
      };
      if (!mergedMetadata.classId || !mergedMetadata.subjectId) {
        if (!silent) {
          toast.error("Please select Class and Subject before saving.");
        }
        return null;
      }

      const docToSave: QuestionPaperDocument = {
        ...currentDoc,
        metadata: mergedMetadata,
        status: overrideStatus || currentDoc.status,
        updatedAtIso: new Date().toISOString(),
      };

      setAutoSaveStatus("saving");
      try {
        if (docToSave.metadata.paperId) {
          const res = await savePaper({
            id: docToSave.metadata.paperId,
            tenantId,
            document: docToSave,
            status: docToSave.status,
          }).unwrap();
          const savedAt = res?.savedAt || new Date().toISOString();
          dispatch({
            type: "MARK_SAVED",
            savedAtIso: savedAt,
            paperId: docToSave.metadata.paperId,
            status: docToSave.status,
            metadataPatch: metadataOverride,
          });
          setAutoSaveStatus("saved");
          if (!silent) {
            toast.success(
              docToSave.status === "FINALIZED"
                ? `Saved "${mergedMetadata.title}" to Finalized Question Papers!`
                : `Draft "${mergedMetadata.title}" updated and saved!`
            );
          }
          onSavedPaper?.(docToSave.metadata.paperId);
          return res?.data;
        }

        const res = await createPaper({
          tenantId,
          document: docToSave,
        }).unwrap();
        const createdId = res?.data?.id as string | undefined;
        const savedAt = res?.data?.updatedAt || new Date().toISOString();
        dispatch({
          type: "MARK_SAVED",
          savedAtIso: savedAt,
          paperId: createdId,
          status: docToSave.status,
          metadataPatch: metadataOverride,
        });
        setAutoSaveStatus("saved");
        if (!silent) {
          toast.success(
            docToSave.status === "FINALIZED"
              ? `Saved "${mergedMetadata.title}" to Finalized Question Papers!`
              : `Saved "${mergedMetadata.title}" to Drafts!`
          );
        }
        if (createdId) {
          onSavedPaper?.(createdId);
        }
        return res?.data;
      } catch {
        setAutoSaveStatus("error");
        return null;
      }
    },
    [createPaper, onSavedPaper, savePaper, tenantId]
  );

  // Debounced background auto-save for persisted papers (1500ms)
  useEffect(() => {
    if (!state.isDirty || !state.present.metadata.paperId) return;
    if (!state.present.metadata.classId || !state.present.metadata.subjectId) return;

    const timer = setTimeout(() => {
      void persistNow(undefined, true);
    }, 1500);

    return () => clearTimeout(timer);
  }, [state.isDirty, state.present, persistNow]);

  return {
    document: state.present,
    isDirty: state.isDirty,
    canUndo: state.past.length > 0,
    canRedo: state.future.length > 0,
    autoSaveStatus,
    isSaving: isCreating || isPatching,
    lastSavedAtIso: state.lastSavedAtIso,
    marksSummary,
    dispatch,
    persistNow,
  };
}
