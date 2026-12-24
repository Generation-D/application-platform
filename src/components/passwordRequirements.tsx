import React from "react";

import { passwordRequirements } from "@/utils/helpers";

const PasswordRequirementsComponent: React.FC<{
  id: string;
  password: string;
}> = ({ id, password }) => (
  <ul
    id={id}
    className="mt-2 space-y-1 text-sm"
    aria-label="Passwortanforderungen"
  >
    {passwordRequirements.map((requirement) => {
      const isSatisfied = requirement.test(password);
      const color =
        password.length == 0
          ? "text-gray-500"
          : isSatisfied
            ? "text-green-600"
            : "text-red-600";
      return (
        <li key={requirement.text} className={`flex items-center ${color}`}>
          <span aria-hidden="true" className="w-5">
            {isSatisfied ? "✓" : "•"}
          </span>
          {requirement.text}
          <span className="sr-only">
            {isSatisfied ? " (erfüllt)" : " (nicht erfüllt)"}
          </span>
        </li>
      );
    })}
  </ul>
);

export default PasswordRequirementsComponent;
