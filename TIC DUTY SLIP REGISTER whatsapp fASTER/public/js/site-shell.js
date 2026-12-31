(() => {
  if (new URLSearchParams(window.location.search).has("portalEmbed")) {
    document.body.classList.add("portal-embedded");
    return;
  }

  const siteLinks = [
    { label: "Services", path: "/services" },
    { label: "Fleet", path: "/fleet" },
    { label: "Packages", path: "/packages" },
    { label: "Destinations", path: "/destinations" },
    { label: "About", path: "/about" },
  ];
  const companyLinks = [
    { label: "About Us", path: "/about" },
    { label: "Booking Enquiry", path: "/booking" },
    { label: "Contact Us", path: "/contact" },
    { label: "Privacy Policy", path: "/privacy-policy" },
    { label: "Terms & Conditions", path: "/terms-and-conditions" },
    { label: "Staff Portal", path: "/staff/login" },
    { label: "Duty Slip Register", path: "/duty-slip/" },
  ];
  const href = (path) => `${window.location.origin}${path}`;
  const header = document.createElement("header");
  header.className = "tic-global-header";
  header.innerHTML = `
    <div class="tic-global-header-inner">
      <a class="tic-global-brand" href="${href("/")}" aria-label="Travel Info Centre home">
        <img src="${window.TicApp.url("/assets/company-logo.jpeg")}" alt="" />
        <span>TRAVEL INFO CENTRE</span>
      </a>
      <nav class="tic-global-nav" aria-label="Main navigation">
        ${siteLinks.map((item) => `<a href="${href(item.path)}">${item.label}</a>`).join("")}
      </nav>
      <a class="tic-global-cta" href="${href("/booking")}">Book Now</a>
      <button class="tic-menu-toggle" type="button" aria-expanded="false" aria-controls="tic-mobile-nav" aria-label="Open navigation menu">Menu</button>
    </div>
    <nav id="tic-mobile-nav" class="tic-mobile-nav" aria-label="Mobile navigation" hidden>
      ${siteLinks.map((item) => `<a href="${href(item.path)}">${item.label}</a>`).join("")}
      <a href="${href("/booking")}">Book Your Ride</a>
    </nav>`;
  document.body.prepend(header);

  const footer = document.createElement("footer");
  footer.className = "tic-global-footer";
  footer.innerHTML = `
    <div class="tic-global-footer-inner">
      <div class="tic-footer-brand">
        <a class="tic-footer-wordmark" href="${href("/")}">TRAVEL INFO CENTRE</a>
        <p>Your trusted travel partner in Varanasi and North India.</p>
        <a href="tel:+919795903030">+91 97959 03030</a>
        <a href="mailto:ticvns@gmail.com">ticvns@gmail.com</a>
      </div>
      <nav class="tic-footer-column" aria-label="Services">
        <h2>Services</h2>
        <a href="${href("/car-rentals")}">Car Rentals</a>
        <a href="${href("/services")}">All Services</a>
        <a href="${href("/spiritual-tourism")}">Spiritual Tourism</a>
        <a href="${href("/corporate-travel")}">Corporate Travel</a>
      </nav>
      <nav class="tic-footer-column" aria-label="Explore">
        <h2>Explore</h2>
        <a href="${href("/fleet")}">Vehicle Fleet</a>
        <a href="${href("/packages")}">Tour Packages</a>
        <a href="${href("/destinations")}">Destinations</a>
        <a href="${href("/contact")}">Contact Us</a>
      </nav>
      <nav class="tic-footer-column" aria-label="Company and legal">
        <h2>Company &amp; Legal</h2>
        ${companyLinks.map((item) => `<a href="${href(item.path)}">${item.label}</a>`).join("")}
        <a class="tic-footer-whatsapp" href="https://wa.me/919795903030" target="_blank" rel="noopener noreferrer">Message on WhatsApp</a>
      </nav>
    </div>
    <div class="tic-footer-bottom">© ${new Date().getFullYear()} Travel Info Centre (TIC), Varanasi. All rights reserved.</div>`;
  document.body.append(footer);

  const toggle = header.querySelector(".tic-menu-toggle");
  const mobileNav = header.querySelector(".tic-mobile-nav");
  toggle.addEventListener("click", () => {
    const isOpen = toggle.getAttribute("aria-expanded") === "true";
    toggle.setAttribute("aria-expanded", String(!isOpen));
    toggle.setAttribute("aria-label", isOpen ? "Open navigation menu" : "Close navigation menu");
    mobileNav.hidden = isOpen;
  });
})();
