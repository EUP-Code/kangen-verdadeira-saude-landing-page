const phoneInput = document.querySelector("#phone");
const signupForm = document.querySelector("#signup-form");
const formStatus = document.querySelector("#form-status");

/** Formats the input as a Brazilian mobile number. */
const handlePhoneInput = (event) => {
  const digits = event.target.value.replace(/\D/g, "").slice(0, 11);
  const areaCode = digits.slice(0, 2);
  const subscriber = digits.slice(2);

  if (digits.length <= 2) {
    event.target.value = digits ? `(${digits}` : "";
    return;
  }

  event.target.value = `(${areaCode}) ${subscriber.slice(0, 5)}${subscriber.length > 5 ? `-${subscriber.slice(5)}` : ""}`;
};

/** Builds the WhatsApp click-to-chat URL with the signup details. */
const buildWhatsAppUrl = () => {
  const message = [
    "Olá! Tenho interesse em ser um distribuidor Kangen.",
    "",
    `Nome: ${signupForm.elements.name.value.trim()}`,
    `E-mail: ${signupForm.elements.email.value.trim()}`,
    `WhatsApp: ${phoneInput.value}`,
  ].join("\n");
  const whatsappUrl = new URL("https://wa.me/5511996772679");
  whatsappUrl.searchParams.set("text", message);

  return whatsappUrl.toString();
};

/** Validates the form and opens WhatsApp with the signup details prefilled. */
const handleFormSubmit = (event) => {
  event.preventDefault();
  formStatus.textContent = "";

  if (!signupForm.reportValidity()) return;

  window.location.assign(buildWhatsAppUrl());
};

phoneInput.addEventListener("input", handlePhoneInput);
signupForm.addEventListener("submit", handleFormSubmit);