import type { ComponentPropsWithRef } from "react";

import * as copy from "#/routes/_signed-in/manage/data/-copy";
import { MdSymbol } from "#/shared/components/symbol";
import { TextField } from "#/shared/components/text-field";
import { countryCodeToFlag, hasCountryCodeFormat } from "#/utils";

interface CountryFieldProps extends Pick<
  ComponentPropsWithRef<"input">,
  "ref" | "name" | "autoFocus" | "onFocus" | "onChange" | "onBlur" | "disabled"
> {
  value: string | undefined;
  error?: string;
}

/** A country code, with its flag once it's complete. */
export function CountryField({ value, ...props }: CountryFieldProps) {
  const countryCode = value?.trim() ?? "";
  return (
    <TextField
      {...props}
      variant="outlined"
      leadingIcon={<MdSymbol>public</MdSymbol>}
      label={copy.country}
      supportingText={copy.countryHint}
      value={value}
      autoCapitalize="characters"
      spellCheck={false}
      trailingIcon={
        hasCountryCodeFormat(countryCode) ? (
          <span className="data-management-country-flag" aria-hidden="true">
            {countryCodeToFlag(countryCode)}
          </span>
        ) : undefined
      }
    />
  );
}
