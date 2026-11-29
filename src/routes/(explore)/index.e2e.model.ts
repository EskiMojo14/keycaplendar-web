import { PageObjectModel } from "#e2e/fixtures/base";

export class ExplorePage extends PageObjectModel {
  url = "/";
  title = "Keycaplendar";

  exploreLink = this.page.getByRole("link", { name: "Explore" });
  liveLink = this.page.getByRole("link", { name: "Live" });

  async openLiveView() {
    await this.liveLink.click();
  }
}

export class LivePage extends PageObjectModel {
  url = "/live";
  title = "Keycaplendar";
}
