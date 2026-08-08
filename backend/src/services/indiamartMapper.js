import { normalizeIndianMobile } from "../utils/phone.js";

const first = (obj, keys) => {
  for (const key of keys) {
    if (obj?.[key] !== undefined && obj?.[key] !== null && obj?.[key] !== "") {
      return obj[key];
    }
  }
  return undefined;
};

export function mapIndiaMartPayload(data) {
  const externalLeadId = first(data, [
    "UNIQUE_QUERY_ID", "unique_query_id", "QUERY_ID", "query_id", "queryId", "id"
  ]);

  return {
    externalLeadId: externalLeadId ? String(externalLeadId) : undefined,
    source: "IndiaMART",
    enquiryType: first(data, ["QUERY_TYPE", "query_type", "ENQUIRY_TYPE", "enquiry_type"]),
    name: first(data, ["SENDER_NAME", "sender_name", "NAME", "name"]),
    mobile: normalizeIndianMobile(first(data, [
      "SENDER_MOBILE", "sender_mobile", "MOBILE", "mobile", "PHONE", "phone"
    ])),
    email: first(data, ["SENDER_EMAIL", "sender_email", "EMAIL", "email"]),
    company: first(data, ["SENDER_COMPANY", "sender_company", "COMPANY", "company"]),
    city: first(data, ["SENDER_CITY", "sender_city", "CITY", "city"]),
    state: first(data, ["SENDER_STATE", "sender_state", "STATE", "state"]),
    product: first(data, ["SUBJECT", "subject", "PRODUCT_NAME", "product_name", "PRODUCT", "product"]),
    quantity: first(data, ["QUANTITY", "quantity", "QTY", "qty"]),
    message: first(data, ["QUERY_MESSAGE", "query_message", "MESSAGE", "message", "DESCRIPTION"]),
    rawPayload: data,
  };
}
