import BEMHelper from "react-bem-helper";

import * as copy from "./copy";

const bem = BEMHelper("wordmark");

export function Wordmark() {
  return (
    <span {...bem()}>
      <img {...bem("logo")} src="/logo.svg" alt="" width={40} height={45} />
      <span {...bem("text")}>{copy.name}</span>
    </span>
  );
}
