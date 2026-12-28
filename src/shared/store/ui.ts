import { createSlice } from "@reduxjs/toolkit";

import type { Collection } from "#/shared/lib/keysets/collections";
import type { RootState } from "#/shared/store";
import { pageLeft } from "#/shared/store/actions";
import type { Tables } from "#types/supabase";

type ModalProps = {
  exploreFilters: unknown;
  statisticsFilters: unknown;
  profile: { name?: string } | undefined;
  designer: { username?: string } | undefined;
  vendor: { name?: string } | undefined;
  material: { name?: string } | undefined;
  region: { name?: string } | undefined;
  manufacturer: { name?: string } | undefined;
  colour: { original?: Tables<"colors"> } | undefined;
  /** The signed-in user's own profile, which the app bar's account menu also opens. */
  accountProfile: undefined;
  collection: Pick<Collection, "id" | "name" | "icon"> | undefined;
  colourSystem: { original?: Tables<"color_systems"> } | undefined;
};

export type Modal = keyof ModalProps;

type ModalTuple = {
  [K in Modal]: [undefined] extends [ModalProps[K]] ? [K, ModalProps[K]?] : [K, ModalProps[K]];
}[Modal];

type ModalPayload = {
  [K in Modal]: [undefined] extends [ModalProps[K]]
    ? { modal: K; props?: ModalProps[K] }
    : { modal: K; props: ModalProps[K] };
}[Modal];

export interface KeysetDetailTransitionSource {
  occurrence: string;
  locationKey: string | undefined;
}

interface UiState {
  modals: Partial<ModalProps>;
  /** Modals whose content may render ahead of opening, such as when the user reaches for them. */
  preparedModals: Partial<Record<Modal, true>>;
  keysetDetailTransitionSource: KeysetDetailTransitionSource | null;
}

const initialState: UiState = {
  modals: {},
  preparedModals: {},
  keysetDetailTransitionSource: null,
};

export const uiSlice = createSlice({
  name: "ui",
  initialState,
  reducers: (create) => ({
    modalOpened: create.preparedReducer(
      // oxlint-disable-next-line typescript/no-unsafe-type-assertion
      (...[modal, props]: ModalTuple) => ({ payload: { modal, props } as ModalPayload }),
      (state, action) => {
        const { modal, props = {} } = action.payload;
        // @ts-expect-error union shenanigans
        state.modals[modal] = props;
      },
    ),
    modalClosed: create.reducer<Modal>((state, action) => {
      const modal = action.payload;
      delete state.modals[modal];
    }),
    modalToggled: create.preparedReducer(
      // oxlint-disable-next-line typescript/no-unsafe-type-assertion
      (...[modal, props]: ModalTuple) => ({ payload: { modal, props } as ModalPayload }),
      (state, action) => {
        const { modal, props = {} } = action.payload;
        if (state.modals[modal]) {
          delete state.modals[modal];
        } else {
          // @ts-expect-error union shenanigans
          state.modals[modal] = props;
        }
      },
    ),
    modalPrepared: create.reducer<Modal>((state, action) => {
      state.preparedModals[action.payload] = true;
    }),
    keysetDetailTransitionSourceChanged: create.reducer<KeysetDetailTransitionSource | null>(
      (state, action) => {
        state.keysetDetailTransitionSource = action.payload;
      },
    ),
  }),
  extraReducers: (builder) => {
    builder.addCase(pageLeft, (state) => {
      state.modals = {};
      state.preparedModals = {};
    });
  },
  selectors: {
    selectModalOpen: (state, modal: Modal) => !!state.modals[modal],
    selectModalPrepared: (state, modal: Modal) =>
      !!state.preparedModals[modal] || !!state.modals[modal],
    selectKeysetDetailTransitionSource: (state) => state.keysetDetailTransitionSource,
  },
});

export const {
  modalOpened,
  modalClosed,
  modalToggled,
  modalPrepared,
  keysetDetailTransitionSourceChanged,
} = uiSlice.actions;
export const { selectModalOpen, selectModalPrepared, selectKeysetDetailTransitionSource } =
  uiSlice.selectors;

export const selectModalProps = <TModal extends Modal>(state: RootState, modal: TModal) =>
  uiSlice.selectSlice(state).modals[modal];
