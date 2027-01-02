export function buildWebsiteInquiryContact(inquiry, userId) {
  if (!inquiry || !userId || !inquiry.id) throw new Error("A website inquiry and signed-in owner are required.");
  const full_name = String(inquiry.full_name || "").trim();
  const email = String(inquiry.email || "").trim().toLowerCase();
  if (!full_name || full_name.length > 160) throw new Error("The inquiry name is invalid.");
  if (!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email) || email.length > 254) {
    throw new Error("The inquiry email is invalid.");
  }
  return {
    user_id: userId,
    source_inquiry_id: inquiry.id,
    full_name,
    email,
    company: String(inquiry.business || "").trim().slice(0, 160) || null,
    stage: "new",
    source: "website inquiry",
    estimated_value: 0,
    next_follow_up: null,
    notes: String(inquiry.message || "").trim().slice(0, 5000) || null
  };
}

export function isWebsiteInquiryConverted(contact, inquiryId) {
  return Boolean(contact && inquiryId && contact.source_inquiry_id === inquiryId);
}
