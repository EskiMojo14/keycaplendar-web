import type { Locator } from "@playwright/test";

import * as dataCopy from "#/routes/_signed-in/manage/data/-copy";
import * as materialsCopy from "#/routes/_signed-in/manage/data/materials/-copy";
import * as regionsCopy from "#/routes/_signed-in/manage/data/regions/-copy";
import { DataDialog } from "#/routes/_signed-in/manage/data/route.e2e.model";
import { DockedDatePickerModel } from "#/shared/components/date-time-pickers/date-picker/index.e2e.model";
import { AutocompleteField } from "#/shared/components/text-field/autocomplete-field/index.e2e.model";
import { pageTitle } from "#/shared/lib/metadata/copy";
import { PageObjectModel } from "#e2e/fixtures/base";

import * as formCopy from "./-components/form/copy";
import * as copy from "./-copy";

class ListingDialog {
  readonly root: Locator;
  regions: AutocompleteField;
  submit: Locator;

  constructor(root: Locator) {
    this.root = root;
    this.regions = new AutocompleteField(
      root.getByRole("combobox", { name: formCopy.fields.regions }),
    );
    this.submit = root.getByRole("button", { name: formCopy.fields.saveListing });
  }
}

export class EditKeysetPage extends PageObjectModel {
  keysetId = "";
  title = pageTitle(copy.edit.title);
  colourway = this.page.getByRole("textbox", { name: formCopy.fields.colorway });
  icDate = new DockedDatePickerModel(
    this.page.getByRole("textbox", { name: formCopy.fields.icDate }),
  );
  material = new AutocompleteField(
    this.page.getByRole("combobox", { name: formCopy.fields.material }),
  );
  createMaterial = this.page.getByRole("button", { name: formCopy.fields.addMaterial });
  createMaterialDialog = new DataDialog(
    this.page.getByRole("dialog", { name: materialsCopy.create }),
    dataCopy.create,
  );
  createRegion = this.page.getByRole("button", { name: formCopy.fields.addRegion });
  createRegionDialog = new DataDialog(
    this.page.getByRole("dialog", { name: regionsCopy.create }),
    dataCopy.create,
  );
  editListingDialog = new ListingDialog(
    this.page.getByRole("dialog", { name: formCopy.fields.editListing }),
  );
  /** The image theme colours found in the thumbnail, named by hex; excludes a saved colour the image lacks. */
  seedColours = this.page
    .getByRole("group", { name: formCopy.fields.seedColour })
    .getByRole("button", { name: /^#[0-9a-f]{6}$/ });
  save = this.page
    .getByRole("toolbar", { name: formCopy.historyToolbar })
    .getByRole("button", { name: formCopy.save });
  reviewIssuesToggle = this.page.getByRole("button", { name: copy.reviewIssues.toggle });
  reviewIssuesSheet = this.page.getByRole("dialog", { name: copy.reviewIssues.title });
  reviewIssuesClose = this.reviewIssuesSheet.getByRole("button", { name: "Close" });

  get url() {
    return `/manage/keysets/edit/${encodeURIComponent(this.keysetId)}`;
  }

  getEditListing(vendor: string) {
    return this.page.getByRole("button", { name: formCopy.fields.editNamedListing(vendor) });
  }

  async gotoKeyset(keysetId: string) {
    this.keysetId = keysetId;
    return this.goto();
  }
}
