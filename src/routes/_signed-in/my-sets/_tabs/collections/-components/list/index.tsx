import { materialShape } from "@kyralabs/m3e-shapes";

import * as formCopy from "#/routes/(keysets)/-components/collection-form/copy";
import { CollectionSymbol } from "#/routes/(keysets)/-components/collection-symbol";
import * as shareCopy from "#/routes/(keysets)/-components/keyset-share-action/copy";
import * as copy from "#/routes/_signed-in/my-sets/_tabs/collections/-copy";
import { Button } from "#/shared/components/buttons/button";
import { IconButton } from "#/shared/components/buttons/icon-button";
import { useShare } from "#/shared/components/buttons/share-button/use-share";
import { EmptyState } from "#/shared/components/empty-state";
import { InternalLinkListItemAction, List, ListItem } from "#/shared/components/list";
import { Menu, MenuDivider, MenuItem } from "#/shared/components/menu";
import { MdSymbol } from "#/shared/components/symbol";
import { collectionShareUrl, type Collection } from "#/shared/lib/keysets/collections";

const backdrop = materialShape("Puffy");

interface CollectionActions {
  onEdit: (collection: Collection) => void;
  onShare: (collection: Collection) => void;
  onStopSharing: (collection: Collection) => void;
  onDelete: (collection: Collection) => void;
}

interface CollectionListProps extends CollectionActions {
  collections: ReadonlyArray<Collection>;
  onCreate: () => void;
}

export function CollectionList({ collections, onCreate, ...actions }: CollectionListProps) {
  if (!collections.length) {
    return (
      <EmptyState
        backdrop={backdrop}
        icon={<MdSymbol>collections_bookmark</MdSymbol>}
        title={copy.emptyTitle}
        headingLevel={1}
        action={
          <Button color="outlined" onClick={onCreate}>
            {formCopy.create}
          </Button>
        }
      />
    );
  }
  return (
    <List aria-label={copy.listLabel}>
      {collections.map((collection) => (
        <ListItem
          key={collection.id}
          leading={<CollectionSymbol icon={collection.icon} />}
          supporting={copy.supporting(collection.keysetCount, collection.shareToken !== null)}
          trailing={
            <>
              {collection.shareToken !== null && (
                <CollectionShareButton name={collection.name} shareToken={collection.shareToken} />
              )}
              <CollectionMenu collection={collection} {...actions} />
            </>
          }
        >
          <InternalLinkListItemAction
            to="/my-sets/collections/$shortId"
            params={{ shortId: collection.shortId }}
          >
            {collection.name}
          </InternalLinkListItemAction>
        </ListItem>
      ))}
    </List>
  );
}

interface CollectionMenuProps extends CollectionActions {
  collection: Collection;
}

function CollectionMenu({
  collection,
  onEdit,
  onShare,
  onStopSharing,
  onDelete,
}: CollectionMenuProps) {
  return (
    <Menu
      // oxlint-disable-next-line react/no-unstable-nested-components
      trigger={(props) => (
        <IconButton
          {...props}
          color="standard"
          width="narrow"
          icon={<MdSymbol>more_vert</MdSymbol>}
          tooltip={copy.actions.tooltip}
          tooltipAsLabel={false}
          aria-label={copy.actions.label(collection.name)}
        />
      )}
    >
      {collection.shareToken === null ? (
        <MenuItem icon={<MdSymbol>link</MdSymbol>} onClick={() => onShare(collection)}>
          {copy.actions.share}
        </MenuItem>
      ) : (
        <MenuItem icon={<MdSymbol>link_off</MdSymbol>} onClick={() => onStopSharing(collection)}>
          {copy.actions.stopSharing}
        </MenuItem>
      )}
      <MenuDivider />
      <MenuItem icon={<MdSymbol>edit</MdSymbol>} onClick={() => onEdit(collection)}>
        {copy.actions.edit}
      </MenuItem>
      <MenuItem icon={<MdSymbol>delete</MdSymbol>} onClick={() => onDelete(collection)}>
        {copy.actions.delete}
      </MenuItem>
    </Menu>
  );
}

interface CollectionShareButtonProps {
  name: string;
  shareToken: string;
}

function CollectionShareButton({ name, shareToken }: CollectionShareButtonProps) {
  const { nativeShare, sharing, share } = useShare(collectionShareUrl(shareToken));
  return (
    <IconButton
      color="standard"
      icon={nativeShare ? <MdSymbol>share</MdSymbol> : <MdSymbol>content_copy</MdSymbol>}
      loading={sharing}
      tooltip={nativeShare ? shareCopy.share : shareCopy.copyLink}
      tooltipAsLabel={false}
      aria-label={nativeShare ? shareCopy.shareLabel(name) : shareCopy.copyLinkLabel(name)}
      onClick={() => void share()}
    />
  );
}
