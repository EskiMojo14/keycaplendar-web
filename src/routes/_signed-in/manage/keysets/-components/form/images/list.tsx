import { useId, type RefObject } from "react";
import BEMHelper from "react-bem-helper";

import * as copy from "#/routes/_signed-in/manage/keysets/-components/form/copy";
import {
  formatMegabytes,
  totalUploadLimit,
} from "#/routes/_signed-in/manage/keysets/-image-limits";
import { Button } from "#/shared/components/buttons/button";
import { IconButton } from "#/shared/components/buttons/icon-button";
import { DraggableList } from "#/shared/components/list/draggable";
import { Menu, MenuItem } from "#/shared/components/menu";
import { MdSymbol } from "#/shared/components/symbol";

import { ImagePreview } from "./preview";

const bem = BEMHelper("keyset-form");

function imageName(value: string | File) {
  if (typeof value !== "string") return value.name;
  if (!URL.canParse(value)) return value;
  const url = new URL(value);
  return url.pathname.split("/").filter(Boolean).at(-1) ?? url.hostname;
}

export interface ImageListItem {
  /** The row's ID in its field array. */
  id: string;
  image: string | File;
  /** A note shown under the image's name. */
  note?: string;
  /** Why the image can't be saved. */
  error?: string;
}

interface ImageListProps {
  label: string;
  addLabel: string;
  addRef: RefObject<HTMLButtonElement | null>;
  items: ReadonlyArray<ImageListItem>;
  disabled: boolean;
  /** Whether to show that the form's new images are too large to save together. */
  tooLarge: boolean;
  onEdit: (index: number | "new") => void;
  onMove: (from: number, to: number) => void;
  onRemove: (index: number) => void;
}

/** A form section listing images to add, edit, reorder and remove. */
export function ImageList({
  label,
  addLabel,
  addRef,
  items,
  disabled,
  tooLarge,
  onEdit,
  onMove,
  onRemove,
}: ImageListProps) {
  const errorId = useId();
  return (
    <section
      {...bem({ element: "section", extra: bem("image-list").className })}
      aria-label={label}
    >
      <h2 {...bem("section-label")}>{label}</h2>
      {items.length > 0 && (
        <DraggableList
          label={label}
          items={items}
          getKey={(item) => item.id}
          getText={(item) => imageName(item.image)}
          disabled={disabled}
          onMove={onMove}
        >
          {(item, index) => {
            const name = imageName(item.image);
            const itemErrorId = `${errorId}-${item.id}`;
            return (
              <>
                <div {...bem("image-list-thumbnail")}>
                  <ImagePreview value={item.image} label="" />
                </div>
                <div {...bem("image-list-text")}>
                  <span {...bem("image-list-name")}>{name}</span>
                  {item.note && <span {...bem("image-list-note")}>{item.note}</span>}
                  {item.error && (
                    <span {...bem("images-error")} id={itemErrorId}>
                      {item.error}
                    </span>
                  )}
                </div>
                <IconButton
                  color="standard"
                  tooltip={copy.fields.editNamedImage(name)}
                  aria-describedby={item.error ? itemErrorId : undefined}
                  data-invalid-image={item.error ? "" : undefined}
                  disabled={disabled}
                  icon={<MdSymbol>edit</MdSymbol>}
                  onClick={() => onEdit(index)}
                />
                <Menu
                  align="end"
                  // oxlint-disable-next-line react/no-unstable-nested-components
                  trigger={(props) => (
                    <IconButton
                      {...props}
                      color="standard"
                      tooltip={copy.fields.moreImageActions(name)}
                      disabled={disabled}
                      icon={<MdSymbol>more_vert</MdSymbol>}
                    />
                  )}
                >
                  <MenuItem
                    icon={<MdSymbol>arrow_upward</MdSymbol>}
                    disabled={index === 0}
                    onClick={() => onMove(index, index - 1)}
                  >
                    {copy.fields.moveImageUp}
                  </MenuItem>
                  <MenuItem
                    icon={<MdSymbol>arrow_downward</MdSymbol>}
                    disabled={index === items.length - 1}
                    onClick={() => onMove(index, index + 1)}
                  >
                    {copy.fields.moveImageDown}
                  </MenuItem>
                  <MenuItem
                    icon={<MdSymbol>delete</MdSymbol>}
                    onClick={() => {
                      onRemove(index);
                      queueMicrotask(() => addRef.current?.focus());
                    }}
                  >
                    {copy.fields.deleteImage(name)}
                  </MenuItem>
                </Menu>
              </>
            );
          }}
        </DraggableList>
      )}
      {tooLarge && (
        <p {...bem("images-error")} id={errorId} role="alert">
          {copy.imagesTooLarge(formatMegabytes(totalUploadLimit))}
        </p>
      )}
      <Button
        ref={addRef}
        aria-describedby={tooLarge ? errorId : undefined}
        color="text"
        icon={<MdSymbol>add</MdSymbol>}
        disabled={disabled}
        onClick={() => onEdit("new")}
      >
        {addLabel}
      </Button>
    </section>
  );
}
