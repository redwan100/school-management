import { arrayMove } from "@dnd-kit/sortable";
import {
  createBuilderId,
  createPaperSection,
  createQuestionItem,
} from "../schemas/paper.schema";
import { buildLanguageSwitchUpdate } from "../utils/localization";
import type {
  HeaderBlock,
  PaperLanguage,
  PaperLayoutConfig,
  PaperMetadata,
  PaperSection,
  QuestionItem,
  QuestionItemType,
  QuestionPaperDocument,
  QuestionStyleOverride,
  TypographyStyleConfig,
} from "../types/paper.types";

const MAX_HISTORY_LENGTH = 50;

export interface PaperBuilderState {
  past: QuestionPaperDocument[];
  present: QuestionPaperDocument;
  future: QuestionPaperDocument[];
  isDirty: boolean;
  lastSavedAtIso: string | null;
}

export type PaperBuilderAction =
  | { type: "LOAD_DOCUMENT"; document: QuestionPaperDocument; markClean?: boolean }
  | {
      type: "MARK_SAVED";
      savedAtIso: string;
      paperId?: string;
      status?: "DRAFT" | "FINALIZED";
      metadataPatch?: Partial<PaperMetadata>;
    }
  | { type: "UPDATE_METADATA"; patch: Partial<PaperMetadata> }
  | { type: "SWITCH_LANGUAGE"; language: PaperLanguage }
  | { type: "UPDATE_LAYOUT"; patch: Partial<PaperLayoutConfig> }
  | {
      type: "UPDATE_GLOBAL_TYPOGRAPHY";
      patch: Partial<PaperLayoutConfig["defaults"]>;
    }
  | { type: "UPDATE_HEADER_BLOCK"; id: string; patch: Partial<HeaderBlock> }
  | { type: "SPLIT_CLASS_SUBJECT_BLOCKS" }
  | { type: "REORDER_HEADER_BLOCKS"; activeId: string; overId: string }
  | { type: "ADD_SECTION"; title?: string; initialType?: QuestionItemType; empty?: boolean }
  | { type: "UPDATE_SECTION"; sectionId: string; patch: Partial<PaperSection> }
  | {
      type: "UPDATE_SECTION_STYLE_OVERRIDES";
      sectionId: string;
      patch: QuestionStyleOverride;
    }
  | { type: "DELETE_SECTION"; sectionId: string }
  | { type: "REORDER_SECTIONS"; activeId: string; overId: string }
  | {
      type: "ADD_QUESTION";
      sectionId: string;
      questionType: QuestionItemType;
      insertAfterId?: string;
    }
  | {
      type: "INSERT_EXISTING_QUESTION";
      sectionId: string;
      item: QuestionItem;
    }
  | {
      type: "UPDATE_QUESTION";
      sectionId: string;
      questionId: string;
      patch: Partial<QuestionItem>;
    }
  | {
      type: "UPDATE_QUESTION_STYLE_OVERRIDES";
      sectionId: string;
      questionId: string;
      patch: QuestionStyleOverride;
    }
  | { type: "DUPLICATE_QUESTION"; sectionId: string; questionId: string }
  | { type: "DELETE_QUESTION"; sectionId: string; questionId: string }
  | {
      type: "REORDER_QUESTIONS";
      sectionId: string;
      activeId: string;
      overId: string;
    }
  | {
      type: "MOVE_QUESTION_STEP";
      sectionId: string;
      questionId: string;
      direction: "up" | "down";
    }
  | {
      type: "IMPORT_EXTRACTED_PAPER";
      mode: "replace" | "append";
      designPreference?: "keep-current" | "match-source";
      targetSectionId?: string;
      metadataPatch?: Partial<PaperMetadata>;
      stylePatch?: Partial<TypographyStyleConfig>;
      pageCountOverride?: number;
      sections: PaperSection[];
    }
  | {
      type: "SET_PAGE_COUNT";
      pageCount: number;
    }
  | {
      type: "AUTO_DISTRIBUTE_PAGES";
      pageCount?: number;
    }
  | { type: "SET_STATUS"; status: "DRAFT" | "FINALIZED" }
  | { type: "UNDO" }
  | { type: "REDO" };

function withHistory(
  state: PaperBuilderState,
  nextDoc: QuestionPaperDocument
): PaperBuilderState {
  const stampedDoc: QuestionPaperDocument = {
    ...nextDoc,
    updatedAtIso: new Date().toISOString(),
  };
  const nextPast = [...state.past, state.present].slice(-MAX_HISTORY_LENGTH);
  return {
    ...state,
    past: nextPast,
    present: stampedDoc,
    future: [],
    isDirty: true,
  };
}

function normalizeSectionOrders(sections: PaperSection[]): PaperSection[] {
  return sections.map((sec, sIdx) => ({
    ...sec,
    order: sIdx,
    items: sec.items.map((item, qIdx) => ({ ...item, order: qIdx })),
  }));
}

export function createInitialBuilderState(
  initialDocument: QuestionPaperDocument
): PaperBuilderState {
  return {
    past: [],
    present: initialDocument,
    future: [],
    isDirty: false,
    lastSavedAtIso: null,
  };
}

export function paperBuilderReducer(
  state: PaperBuilderState,
  action: PaperBuilderAction
): PaperBuilderState {
  switch (action.type) {
    case "LOAD_DOCUMENT":
      return {
        past: [],
        present: action.document,
        future: [],
        isDirty: action.markClean ? false : state.isDirty,
        lastSavedAtIso: action.markClean ? action.document.updatedAtIso : state.lastSavedAtIso,
      };

    case "MARK_SAVED":
      return {
        ...state,
        present: {
          ...state.present,
          status: action.status || state.present.status,
          metadata: {
            ...state.present.metadata,
            ...(action.metadataPatch || {}),
            ...(action.paperId ? { paperId: action.paperId } : {}),
          },
          updatedAtIso: action.savedAtIso,
        },
        isDirty: false,
        lastSavedAtIso: action.savedAtIso,
      };

    case "UPDATE_METADATA":
      return withHistory(state, {
        ...state.present,
        metadata: {
          ...state.present.metadata,
          ...action.patch,
        },
      });

    case "SWITCH_LANGUAGE": {
      const updates = buildLanguageSwitchUpdate(state.present, action.language);
      return withHistory(state, {
        ...state.present,
        metadata: {
          ...state.present.metadata,
          ...updates.metadataPatch,
        },
        layoutConfig: {
          ...state.present.layoutConfig,
          defaults: {
            ...state.present.layoutConfig.defaults,
            ...updates.layoutDefaultsPatch,
          },
        },
        headerBlocks: updates.headerBlocksPatch,
        sections: updates.sectionsPatch,
      });
    }

    case "UPDATE_LAYOUT":
      return withHistory(state, {
        ...state.present,
        layoutConfig: {
          ...state.present.layoutConfig,
          ...action.patch,
        },
      });

    case "UPDATE_GLOBAL_TYPOGRAPHY":
      return withHistory(state, {
        ...state.present,
        layoutConfig: {
          ...state.present.layoutConfig,
          defaults: {
            ...state.present.layoutConfig.defaults,
            ...action.patch,
          },
        },
      });

    case "UPDATE_HEADER_BLOCK": {
      const updated = state.present.headerBlocks.map((block) =>
        block.id === action.id ? { ...block, ...action.patch } : block
      );
      return withHistory(state, {
        ...state.present,
        headerBlocks: updated,
      });
    }

    case "SPLIT_CLASS_SUBJECT_BLOCKS": {
      const hasClass = state.present.headerBlocks.some((b) => b.type === "CLASS_META");
      const hasSubject = state.present.headerBlocks.some((b) => b.type === "SUBJECT_META");
      if (hasClass && hasSubject) return state;

      const combinedIdx = state.present.headerBlocks.findIndex(
        (b) => b.type === "CLASS_SUBJECT_META"
      );
      const source = combinedIdx >= 0 ? state.present.headerBlocks[combinedIdx] : undefined;
      const baseStyle = {
        visible: true,
        align: source?.align || ("center" as const),
        fontSizePt: source?.fontSizePt || 10.5,
        fontWeight: source?.fontWeight || ("semibold" as const),
        bottomDivider: source?.bottomDivider || ("none" as const),
        dividerColor: source?.dividerColor || "#0f172a",
        dividerThicknessPx: source?.dividerThicknessPx || 1,
        textColor: source?.textColor,
      };

      const nextBlocks: HeaderBlock[] = [];
      state.present.headerBlocks.forEach((b, idx) => {
        if (idx === combinedIdx) {
          if (!hasClass) {
            nextBlocks.push({
              id: "hb_class_meta",
              type: "CLASS_META",
              order: 0,
              marginBottomMm: 1,
              ...baseStyle,
            });
          }
          if (!hasSubject) {
            nextBlocks.push({
              id: "hb_subject_meta",
              type: "SUBJECT_META",
              order: 0,
              marginBottomMm: 1.5,
              ...baseStyle,
            });
          }
          nextBlocks.push({ ...b, visible: false });
        } else {
          nextBlocks.push(b);
        }
      });

      if (combinedIdx < 0) {
        if (!hasClass) {
          nextBlocks.push({
            id: "hb_class_meta",
            type: "CLASS_META",
            order: 0,
            marginBottomMm: 1,
            ...baseStyle,
          });
        }
        if (!hasSubject) {
          nextBlocks.push({
            id: "hb_subject_meta",
            type: "SUBJECT_META",
            order: 0,
            marginBottomMm: 1.5,
            ...baseStyle,
          });
        }
      }

      return withHistory(state, {
        ...state.present,
        headerBlocks: nextBlocks.map((b, idx) => ({ ...b, order: idx })),
      });
    }

    case "REORDER_HEADER_BLOCKS": {
      const sorted = [...state.present.headerBlocks].sort((a, b) => a.order - b.order);
      const oldIndex = sorted.findIndex((b) => b.id === action.activeId);
      const newIndex = sorted.findIndex((b) => b.id === action.overId);
      if (oldIndex < 0 || newIndex < 0 || oldIndex === newIndex) return state;
      const reordered = arrayMove(sorted, oldIndex, newIndex).map((block, idx) => ({
        ...block,
        order: idx,
      }));
      return withHistory(state, {
        ...state.present,
        headerBlocks: reordered,
      });
    }

    case "ADD_SECTION": {
      const nextSec = createPaperSection(
        state.present.sections.length,
        action.title,
        state.present.metadata.language,
        action.initialType || "SHORT_WRITTEN",
        Boolean(action.empty)
      );
      return withHistory(state, {
        ...state.present,
        sections: normalizeSectionOrders([...state.present.sections, nextSec]),
      });
    }

    case "UPDATE_SECTION": {
      const updated = state.present.sections.map((sec) =>
        sec.id === action.sectionId ? { ...sec, ...action.patch } : sec
      );
      return withHistory(state, {
        ...state.present,
        sections: updated,
      });
    }

    case "UPDATE_SECTION_STYLE_OVERRIDES": {
      const updated = state.present.sections.map((sec) =>
        sec.id === action.sectionId
          ? {
              ...sec,
              styleOverrides: {
                ...(sec.styleOverrides || {}),
                ...action.patch,
              },
            }
          : sec
      );
      return withHistory(state, {
        ...state.present,
        sections: updated,
      });
    }

    case "DELETE_SECTION": {
      const remaining = state.present.sections.filter((s) => s.id !== action.sectionId);
      return withHistory(state, {
        ...state.present,
        sections: normalizeSectionOrders(remaining),
      });
    }

    case "REORDER_SECTIONS": {
      const oldIndex = state.present.sections.findIndex((s) => s.id === action.activeId);
      const newIndex = state.present.sections.findIndex((s) => s.id === action.overId);
      if (oldIndex < 0 || newIndex < 0 || oldIndex === newIndex) return state;
      const reordered = arrayMove(state.present.sections, oldIndex, newIndex);
      return withHistory(state, {
        ...state.present,
        sections: normalizeSectionOrders(reordered),
      });
    }

    case "ADD_QUESTION": {
      const updated = state.present.sections.map((sec) => {
        if (sec.id !== action.sectionId) return sec;
        const newItem = createQuestionItem(
          action.questionType,
          sec.items.length,
          state.present.metadata.language
        );
        if (!action.insertAfterId) {
          return { ...sec, items: [...sec.items, newItem] };
        }
        const idx = sec.items.findIndex((q) => q.id === action.insertAfterId);
        if (idx < 0) {
          return { ...sec, items: [...sec.items, newItem] };
        }
        const nextItems = [...sec.items];
        nextItems.splice(idx + 1, 0, newItem);
        return { ...sec, items: nextItems };
      });
      return withHistory(state, {
        ...state.present,
        sections: normalizeSectionOrders(updated),
      });
    }

    case "INSERT_EXISTING_QUESTION": {
      const cloned: QuestionItem = {
        ...action.item,
        id: createBuilderId("q"),
      };
      const updated = state.present.sections.map((sec) =>
        sec.id === action.sectionId ? { ...sec, items: [...sec.items, cloned] } : sec
      );
      return withHistory(state, {
        ...state.present,
        sections: normalizeSectionOrders(updated),
      });
    }

    case "UPDATE_QUESTION": {
      const updated = state.present.sections.map((sec) => {
        if (sec.id !== action.sectionId) return sec;
        return {
          ...sec,
          items: sec.items.map((item) =>
            item.id === action.questionId ? { ...item, ...action.patch } : item
          ),
        };
      });
      return withHistory(state, {
        ...state.present,
        sections: updated,
      });
    }

    case "UPDATE_QUESTION_STYLE_OVERRIDES": {
      const updated = state.present.sections.map((sec) => {
        if (sec.id !== action.sectionId) return sec;
        return {
          ...sec,
          items: sec.items.map((item) =>
            item.id === action.questionId
              ? {
                  ...item,
                  styleOverrides: {
                    ...(item.styleOverrides || {}),
                    ...action.patch,
                  },
                }
              : item
          ),
        };
      });
      return withHistory(state, {
        ...state.present,
        sections: updated,
      });
    }

    case "DUPLICATE_QUESTION": {
      const updated = state.present.sections.map((sec) => {
        if (sec.id !== action.sectionId) return sec;
        const idx = sec.items.findIndex((item) => item.id === action.questionId);
        if (idx < 0) return sec;
        const source = sec.items[idx];
        const copy: QuestionItem = {
          ...structuredClone(source),
          id: createBuilderId("q"),
        };
        const nextItems = [...sec.items];
        nextItems.splice(idx + 1, 0, copy);
        return { ...sec, items: nextItems };
      });
      return withHistory(state, {
        ...state.present,
        sections: normalizeSectionOrders(updated),
      });
    }

    case "DELETE_QUESTION": {
      const updated = state.present.sections.map((sec) => {
        if (sec.id !== action.sectionId) return sec;
        return {
          ...sec,
          items: sec.items.filter((item) => item.id !== action.questionId),
        };
      });
      return withHistory(state, {
        ...state.present,
        sections: normalizeSectionOrders(updated),
      });
    }

    case "REORDER_QUESTIONS": {
      const updated = state.present.sections.map((sec) => {
        if (sec.id !== action.sectionId) return sec;
        const oldIndex = sec.items.findIndex((q) => q.id === action.activeId);
        const newIndex = sec.items.findIndex((q) => q.id === action.overId);
        if (oldIndex < 0 || newIndex < 0 || oldIndex === newIndex) return sec;
        return {
          ...sec,
          items: arrayMove(sec.items, oldIndex, newIndex),
        };
      });
      return withHistory(state, {
        ...state.present,
        sections: normalizeSectionOrders(updated),
      });
    }

    case "MOVE_QUESTION_STEP": {
      const updated = state.present.sections.map((sec) => {
        if (sec.id !== action.sectionId) return sec;
        const idx = sec.items.findIndex((q) => q.id === action.questionId);
        if (idx < 0) return sec;
        const targetIdx = action.direction === "up" ? idx - 1 : idx + 1;
        if (targetIdx < 0 || targetIdx >= sec.items.length) return sec;
        return {
          ...sec,
          items: arrayMove(sec.items, idx, targetIdx),
        };
      });
      return withHistory(state, {
        ...state.present,
        sections: normalizeSectionOrders(updated),
      });
    }

    case "IMPORT_EXTRACTED_PAPER": {
      const incomingSections = action.sections || [];
      if (incomingSections.length === 0) return state;

      if (action.mode === "append") {
        const flatImportedItems = incomingSections.flatMap((sec) => sec.items);
        const fallbackSecId =
          action.targetSectionId || state.present.sections[0]?.id;
        const updatedSections = state.present.sections.map((sec) =>
          sec.id === fallbackSecId
            ? { ...sec, items: [...sec.items, ...flatImportedItems] }
            : sec
        );
        return withHistory(state, {
          ...state.present,
          sections: normalizeSectionOrders(updatedSections),
        });
      }

      const nextLanguage =
        action.metadataPatch?.language || state.present.metadata.language;
      const shouldMatchSource = action.designPreference === "match-source";

      const sanitizedSections = shouldMatchSource
        ? incomingSections
        : incomingSections.map((sec) => ({
            ...sec,
            headerLayout: undefined,
            showQuestionMarks: sec.showQuestionMarks,
          }));

      return withHistory(state, {
        ...state.present,
        metadata: {
          ...state.present.metadata,
          ...(action.metadataPatch || {}),
        },
        layoutConfig: {
          ...state.present.layoutConfig,
          ...(action.pageCountOverride
            ? { pageCount: action.pageCountOverride }
            : {}),
          defaults: {
            ...state.present.layoutConfig.defaults,
            ...(shouldMatchSource && action.stylePatch ? action.stylePatch : {}),
            fontFamily:
              nextLanguage === "BN"
                ? "noto-bengali"
                : state.present.layoutConfig.defaults.fontFamily,
            optionLabelStyle:
              shouldMatchSource && action.stylePatch?.optionLabelStyle
                ? action.stylePatch.optionLabelStyle
                : nextLanguage === "BN"
                ? "BANGLA_KA"
                : state.present.layoutConfig.defaults.optionLabelStyle,
          },
        },
        sections: normalizeSectionOrders(sanitizedSections),
      });
    }

    case "SET_PAGE_COUNT": {
      const nextCount = Math.min(30, Math.max(1, Math.round(action.pageCount) || 1));
      const adjustedSections = state.present.sections.map((sec) => ({
        ...sec,
        pageNumber:
          nextCount === 1
            ? undefined
            : sec.pageNumber && sec.pageNumber > nextCount
            ? nextCount
            : sec.pageNumber,
        startOnNewPage: nextCount === 1 ? false : sec.startOnNewPage,
        items: sec.items.map((item) => ({
          ...item,
          pageNumber:
            nextCount === 1
              ? undefined
              : item.pageNumber && item.pageNumber > nextCount
              ? nextCount
              : item.pageNumber,
          startOnNewPage: nextCount === 1 ? false : item.startOnNewPage,
        })),
      }));

      return withHistory(state, {
        ...state.present,
        layoutConfig: {
          ...state.present.layoutConfig,
          pageCount: nextCount,
        },
        sections: adjustedSections,
      });
    }

    case "AUTO_DISTRIBUTE_PAGES": {
      const targetPages = Math.min(
        30,
        Math.max(
          1,
          Math.round(action.pageCount ?? state.present.layoutConfig.pageCount ?? 1)
        )
      );
      if (targetPages <= 1) {
        const cleared = state.present.sections.map((sec) => ({
          ...sec,
          pageNumber: undefined,
          startOnNewPage: false,
          items: sec.items.map((item) => ({
            ...item,
            pageNumber: undefined,
            startOnNewPage: false,
          })),
        }));
        return withHistory(state, {
          ...state.present,
          layoutConfig: { ...state.present.layoutConfig, pageCount: 1 },
          sections: cleared,
        });
      }

      const itemWeight = (item: QuestionItem): number => {
        if (item.type === "CREATIVE") {
          return 2.4 + (item.creative?.subQuestions.length || 0) * 0.45;
        }
        if (item.type === "LONG_WRITTEN") return 2.2;
        if (item.type === "MATCHING") return 2.0;
        if (item.type === "MCQ") return 1.1;
        return 1.2;
      };

      const totalWeight = state.present.sections.reduce(
        (sum, sec) => sum + sec.items.reduce((s, q) => s + itemWeight(q), 0),
        0
      );
      const weightPerPage = Math.max(1, totalWeight / targetPages);

      let runningWeight = 0;
      const distributedSections = state.present.sections.map((sec) => {
        const nextItems = sec.items.map((item) => {
          // Page 1 holds header so allow slightly fewer items (~85%) on first page
          const effectiveRunning = runningWeight + weightPerPage * 0.18;
          const assignedPage = Math.min(
            targetPages,
            Math.max(1, Math.floor(effectiveRunning / weightPerPage) + 1)
          );
          runningWeight += itemWeight(item);
          return {
            ...item,
            pageNumber: assignedPage,
            startOnNewPage: false,
          };
        });
        return {
          ...sec,
          pageNumber: undefined,
          startOnNewPage: false,
          items: nextItems,
        };
      });

      return withHistory(state, {
        ...state.present,
        layoutConfig: {
          ...state.present.layoutConfig,
          pageCount: targetPages,
        },
        sections: distributedSections,
      });
    }

    case "SET_STATUS":
      return withHistory(state, {
        ...state.present,
        status: action.status,
      });

    case "UNDO": {
      if (state.past.length === 0) return state;
      const previous = state.past[state.past.length - 1];
      return {
        ...state,
        past: state.past.slice(0, -1),
        present: previous,
        future: [state.present, ...state.future].slice(0, MAX_HISTORY_LENGTH),
        isDirty: true,
      };
    }

    case "REDO": {
      if (state.future.length === 0) return state;
      const next = state.future[0];
      return {
        ...state,
        past: [...state.past, state.present].slice(-MAX_HISTORY_LENGTH),
        present: next,
        future: state.future.slice(1),
        isDirty: true,
      };
    }

    default:
      return state;
  }
}
