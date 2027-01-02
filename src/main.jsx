import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowDown,
  ArrowLeftRight,
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  CalendarDays,
  Check,
  Clock3,
  HeartPulse,
  MapPin,
  Menu,
  MessageCircle,
  Mail,
  Phone,
  ScanLine,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Syringe,
  X,
} from "lucide-react";
import "./styles.css";

const clinicPhone = "08038011742";
const whatsappNumber = "2348038011742";
const clinicEmail = "asabardentallandmaxillofacialc@gmail.com";
const clinicAddress =
  "Suite 25/26, 2nd Floor, Amadubem Plaza, 4 Onwuegbuzia Street, beside Konwea Plaza, Asaba, Delta State, Nigeria";
const sitePaths = {
  home: "/",
  about: "/#about",
  services: "/#services",
  portfolio: "/portfolio",
  patientCard: "/get-your-card",
  appointment: "/appointment",
  contact: "/contact",
};

async function apiRequest(path, options = {}) {
  const headers = {
    ...(options.body ? { "Content-Type": "application/json" } : {}),
    ...options.headers,
  };
  const response = await fetch(path, { ...options, headers });
  const result = await response.json();

  if (!response.ok) {
    throw new Error(
      result.error || `Request failed with status ${response.status}.`,
    );
  }

  return result;
}

function secureRecordTransportAvailable() {
  const localHosts = new Set(["localhost", "127.0.0.1", "::1"]);
  return (
    window.location.protocol === "https:" ||
    localHosts.has(window.location.hostname)
  );
}

function appointmentSmsDraft(payload) {
  const phone = payload.phone.replace(/[^\d+]/g, "");
  const date = payload.preferredDate ? ` on ${payload.preferredDate}` : "";
  const message = `Hello ${payload.name}, your appointment request for ${payload.service}${date} at Asabar Dental & Maxillofacial Clinic has been approved. Please call ${clinicPhone} if you need to make changes. Thank you.`;
  return `sms:${phone}?body=${encodeURIComponent(message)}`;
}

function patientCardSmsDraft(payload) {
  const phone = payload.phone.replace(/[^\d+]/g, "");
  const message = `Hello ${payload.name}, we received your patient card request at Asabar Dental & Maxillofacial Clinic. Please contact us at ${clinicPhone} if you have any questions. Thank you.`;
  return `sms:${phone}?body=${encodeURIComponent(message)}`;
}

async function uploadPortfolioImage(file) {
  if (file.size > 8 * 1024 * 1024) {
    throw new Error("Portfolio images must be no larger than 8 MB.");
  }
  const result = await apiRequest("/api/admin/portfolio/image", {
    method: "POST",
    headers: { "Content-Type": file.type },
    body: file,
  });
  return result.source;
}

function createPortfolioId() {
  return `portfolio-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

function BeforeAfterSlider({ beforeSource, afterSource, alt }) {
  const [position, setPosition] = useState(50);

  return (
    <div
      className="gallery-comparison"
      style={{ "--comparison-position": `${position}%` }}
    >
      <img
        alt={`${alt} — after`}
        className="gallery-comparison__image"
        loading="lazy"
        src={afterSource}
      />
      <img
        alt={`${alt} — before`}
        className="gallery-comparison__image gallery-comparison__before"
        loading="lazy"
        src={beforeSource}
      />
      <span aria-hidden="true" className="gallery-comparison__divider" />
      <input
        aria-label={`Before and after comparison: ${alt}`}
        aria-valuetext={`Before visible to ${position} percent`}
        className="gallery-comparison__control"
        max="100"
        min="0"
        onChange={(event) => setPosition(Number(event.target.value))}
        type="range"
        value={position}
      />
      <span aria-hidden="true" className="gallery-comparison__handle">
        <ArrowLeftRight size={18} />
      </span>
      <span
        aria-hidden="true"
        className="gallery-comparison__label gallery-comparison__label--before"
      >
        Before
      </span>
      <span
        aria-hidden="true"
        className="gallery-comparison__label gallery-comparison__label--after"
      >
        After
      </span>
    </div>
  );
}

const services = [
  {
    id: "emergencies",
    title: "Dental emergencies",
    archLabel: "Emergency care",
    detail: "Prompt assessment and care for urgent dental concerns.",
    icon: HeartPulse,
    highlights: ["Urgent assessment", "Treatment options discussed"],
  },
  {
    id: "extractions",
    title: "Teeth extractions",
    archLabel: "Extractions",
    detail: "Assessment and removal of teeth when clinically indicated.",
    icon: Syringe,
    highlights: ["Clinical assessment", "Aftercare guidance"],
  },
  {
    id: "cleaning",
    title: "Scaling & polishing",
    archLabel: "Scaling & polishing",
    detail: "Professional cleaning to help remove plaque and tartar.",
    icon: Sparkles,
    highlights: ["Professional cleaning", "Oral hygiene guidance"],
  },
  {
    id: "whitening",
    title: "Teeth whitening",
    archLabel: "Whitening",
    detail: "Professional options for a brighter-looking smile.",
    icon: Sparkles,
    highlights: [
      "Suitability discussed",
      "Options explained during consultation",
    ],
  },
  {
    id: "oral-health",
    title: "Oral health conditions",
    archLabel: "Oral health",
    detail: "Assessment and care for a range of oral health conditions.",
    icon: HeartPulse,
    highlights: ["Assessment of concerns", "Care options explained"],
  },
  {
    id: "artificial-teeth",
    title: "Artificial teeth fabrication",
    archLabel: "Artificial teeth",
    detail: "Custom dental prostheses and restorative solutions.",
    icon: BadgeCheck,
    highlights: ["Custom prostheses", "Suitability discussed"],
  },
  {
    id: "fillings",
    title: "Dental fillings",
    archLabel: "Fillings",
    detail: "Restoration of teeth affected by decay or damage.",
    icon: Stethoscope,
    highlights: [
      "Assessment before treatment",
      "Restoration options explained",
    ],
  },
  {
    id: "x-rays",
    title: "Dental X-rays",
    archLabel: "Dental X-rays",
    detail: "Imaging to support diagnosis and treatment planning.",
    icon: ScanLine,
    highlights: ["Imaging when clinically indicated", "Supports diagnosis"],
  },
  {
    id: "oral-surgery",
    title: "Oral & maxillofacial surgery",
    archLabel: "Oral surgery",
    detail: "Assessment and surgical care for the mouth, jaws and face.",
    icon: Stethoscope,
    highlights: ["Mouth, jaw and face", "Assessment and care"],
  },
  {
    id: "consultation",
    title: "Specialist consultation",
    archLabel: "Consultation",
    detail: "Consultation, evaluation and treatment guidance.",
    icon: ShieldCheck,
    highlights: ["Discuss your concerns", "Plan an appropriate next step"],
  },
];

function Header() {
  const [menuOpen, setMenuOpen] = useState(false);

  const closeMenu = () => setMenuOpen(false);

  return (
    <header className="site-header">
      <div className="header-inner container">
        <a
          className="brand"
          href={sitePaths.home}
          onClick={closeMenu}
          aria-label="ADMC home"
        >
          <img src="/images/admc-logo.webp" alt="" />
          <span className="brand-name">
            <strong>ASABAR DENTAL</strong>
            <span>&amp; MAXILLOFACIAL CLINIC</span>
          </span>
        </a>

        <button
          aria-label={menuOpen ? "Close navigation" : "Open navigation"}
          aria-expanded={menuOpen}
          aria-controls="primary-navigation"
          className="menu-toggle"
          onClick={() => setMenuOpen((open) => !open)}
          type="button"
        >
          {menuOpen ? <X size={21} /> : <Menu size={21} />}
        </button>

        <nav
          className={`primary-navigation${menuOpen ? " primary-navigation--open" : ""}`}
          id="primary-navigation"
        >
          <a href={sitePaths.about} onClick={closeMenu}>
            About
          </a>
          <a href={sitePaths.services} onClick={closeMenu}>
            Services
          </a>
          <a href={sitePaths.portfolio} onClick={closeMenu}>
            Portfolio
          </a>
          <a href={sitePaths.patientCard} onClick={closeMenu}>
            Get your card
          </a>
          <a href={sitePaths.contact} onClick={closeMenu}>
            Contact
          </a>
          <a
            className="header-phone"
            href={`tel:${clinicPhone}`}
            onClick={closeMenu}
          >
            <Phone size={14} /> {clinicPhone}
          </a>
          <a
            className="button button--small button--nav"
            href={sitePaths.appointment}
            onClick={closeMenu}
          >
            Request a visit <ArrowUpRight size={16} />
          </a>
        </nav>
      </div>
    </header>
  );
}

function Hero() {
  return (
    <section className="hero" id="home">
      <div className="hero-photo" aria-hidden="true">
        <img src="/images/hero-surgery.jpg" alt="" />
      </div>
      <div className="hero-inner container">
        <div className="hero-copy">
          <p className="eyebrow hero-eyebrow">
            <span className="eyebrow-dot" /> DENTAL CARE IN ASABA
          </p>
          <h1>
            Thoughtful dental care <span>for your smile.</span>
          </h1>
          <p className="hero-description">
            Dental and oral &amp; maxillofacial care, with a personal approach
            close to home.
          </p>
          <div className="hero-actions">
            <a
              className="button button--hero-primary"
              href={sitePaths.appointment}
            >
              Request a visit <ArrowRight size={17} />
            </a>
            <a className="text-link hero-secondary" href={sitePaths.services}>
              Our services <ArrowDown size={16} />
            </a>
          </div>
          <div className="hero-highlights">
            <div className="hero-highlight">
              <span className="hero-highlight-icon">
                <ShieldCheck size={17} />
              </span>
              <span>
                <strong>Care with clarity</strong>
                <small>Understand your options</small>
              </span>
            </div>
            <div className="hero-highlight">
              <span className="hero-highlight-icon">
                <MapPin size={17} />
              </span>
              <span>
                <strong>Here in Asaba</strong>
                <small>Amadubem Plaza</small>
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function Services() {
  const [selectedServiceId, setSelectedServiceId] = useState(services[5].id);
  const selectedService =
    services.find((service) => service.id === selectedServiceId) || services[0];
  const toothRise = [6, 30, 51, 67, 78, 78, 67, 51, 30, 6];
  const toothTilt = [-12, -9, -6, -3, -1, 1, 3, 6, 9, 12];

  return (
    <section className="section services-section" id="services">
      <div className="container services-container">
        <div className="services-heading">
          <p className="eyebrow">OUR SERVICES</p>
          <h2>
            Care for every <span>smile.</span>
          </h2>
          <p>
            Explore dental and oral &amp; maxillofacial services available at
            the clinic.
          </p>
        </div>

        <div
          className="service-arch"
          role="group"
          aria-label="Choose a service"
        >
          <div className="service-arch-track">
            {services.map(({ id, title, archLabel, icon: Icon }, index) => {
              const isSelected = selectedServiceId === id;
              return (
                <button
                  aria-label={`Show ${title} details`}
                  aria-pressed={isSelected}
                  className={`service-tooth${isSelected ? " service-tooth--active" : ""}`}
                  key={id}
                  onClick={() => setSelectedServiceId(id)}
                  style={{
                    "--tooth-bottom": `${toothRise[index]}px`,
                    "--tooth-left": `${6 + (index / (services.length - 1)) * 88}%`,
                    "--tooth-tilt": `${toothTilt[index]}deg`,
                  }}
                  type="button"
                >
                  <svg
                    aria-hidden="true"
                    className="service-tooth-shape"
                    viewBox="0 0 105 136"
                  >
                    <defs>
                      <linearGradient
                        id={`service-tooth-fill-${id}`}
                        x1="0"
                        x2="1"
                        y1="0"
                        y2="1"
                      >
                        <stop
                          offset="0"
                          stopColor={isSelected ? "#67b2ff" : "#ffffff"}
                        />
                        <stop
                          offset="0.56"
                          stopColor={isSelected ? "#137fe8" : "#f9fbff"}
                        />
                        <stop
                          offset="1"
                          stopColor={isSelected ? "#075fc3" : "#dce5ef"}
                        />
                      </linearGradient>
                    </defs>
                    <path
                      d="M52.5 6C42 1 36 7 27 6 13 5 5 14 5 29c0 15 7 27 11 40 4 14 5 39 14 52 7 10 14 5 19-12 2-8 5-11 8.5-11s6.5 3 8.5 11c5 17 12 22 19 12 9-13 10-38 14-52 4-13 11-25 11-40 0-15-8-24-22-23-9 1-15-5-25.5 0Z"
                      style={{ fill: `url(#service-tooth-fill-${id})` }}
                    />
                  </svg>
                  <span className="service-tooth-content">
                    <Icon aria-hidden="true" size={23} strokeWidth={1.9} />
                    <span>{archLabel}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <article className="service-detail-panel" aria-live="polite">
          <div className="service-detail-copy">
            <p className="eyebrow">SERVICE INFORMATION</p>
            <h3>{selectedService.title}</h3>
            <p>{selectedService.detail}</p>
            <ul className="service-highlights">
              {selectedService.highlights.map((highlight) => (
                <li key={highlight}>
                  <Check size={16} />
                  {highlight}
                </li>
              ))}
            </ul>
          </div>
          <div className="service-detail-actions">
            <a className="button button--service" href={sitePaths.appointment}>
              <CalendarDays size={17} /> Book a consultation
            </a>
            <a
              className="button button--service-outline"
              href={sitePaths.appointment}
            >
              Learn more <ArrowRight size={16} />
            </a>
          </div>
        </article>
      </div>
    </section>
  );
}

function Clinic() {
  return (
    <section className="section clinic-section" id="about">
      <div className="container clinic-layout">
        <div className="clinic-photos">
          <img
            className="clinic-photo clinic-photo--main"
            src="/images/surgeon-at-work.webp"
            alt="Dental professional working in a clinical setting"
            loading="lazy"
          />
          <img
            className="clinic-photo clinic-photo--small"
            src="/images/theatre-equipment.webp"
            alt="Equipment in the clinic's operating theatre"
            loading="lazy"
          />
          <div className="clinic-photo-note">
            <span className="clinic-note-check">
              <Check size={16} />
            </span>
            <span>
              <strong>Local care, close by</strong>
              <small>Serving the Asaba community</small>
            </span>
          </div>
        </div>
        <div className="clinic-copy">
          <p className="eyebrow">A WELCOME PLACE FOR YOUR CARE</p>
          <h2>
            Good care starts with <span>listening.</span>
          </h2>
          <p>
            At Asabar Dental and Maxillofacial Clinic, we’re here to help you
            understand your options and take the next step in your care.
          </p>
          <p>
            Whether you’re looking for a dental check-up or have a concern about
            your oral health, contact us to discuss a visit.
          </p>
          <p>
            Care is planned with consideration for each patient’s age and
            medical condition, and procedures are carried out under aseptic
            conditions.
          </p>
          <div className="doctor-card">
            <span className="doctor-icon">
              <Stethoscope size={21} />
            </span>
            <div>
              <small>CLINICAL LEAD</small>
              <strong>Dr Osagie</strong>
              <p>
                Dental surgeon, Consultant Oral &amp; Maxillofacial Surgeon and
                Fellow of the West African College of Surgeons, with over 25
                years of experience.
              </p>
            </div>
          </div>
          <ul className="clinic-points">
            <li>
              <Check size={17} /> Dental consultations and care
            </li>
            <li>
              <Check size={17} /> Oral and maxillofacial services
            </li>
            <li>
              <Check size={17} /> Easy to find in Amadubem Plaza
            </li>
          </ul>
          <a className="text-link text-link--green" href={sitePaths.contact}>
            Get directions <ArrowRight size={17} />
          </a>
        </div>
      </div>
    </section>
  );
}

function Portfolio() {
  const [items, setItems] = useState([]);
  const [visibleCount, setVisibleCount] = useState(4);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    function showUpdatedPortfolio(event) {
      if (active && Array.isArray(event.detail)) {
        setItems(event.detail);
        setError("");
      }
    }

    apiRequest("/api/portfolio")
      .then(({ items: portfolioItems }) => {
        if (active) {
          setItems(portfolioItems);
          setError("");
        }
      })
      .catch((requestError) => {
        if (active) {
          setError(requestError.message);
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    window.addEventListener("admc-portfolio-updated", showUpdatedPortfolio);
    return () => {
      active = false;
      window.removeEventListener(
        "admc-portfolio-updated",
        showUpdatedPortfolio,
      );
    };
  }, []);

  return (
    <section className="section gallery-section" id="portfolio">
      <div className="container">
        <div className="section-heading section-heading--gallery">
          <div>
            <p className="eyebrow">OUR PORTFOLIO</p>
            <h2>
              Care and clinic, <span>in focus.</span>
            </h2>
          </div>
          <a className="text-link" href={sitePaths.contact}>
            Plan your visit <ArrowRight size={17} />
          </a>
        </div>
        <div className="gallery-grid">
          {items
            .slice(0, visibleCount)
            .map(({ id, source, afterSource, alt, className }) => (
              <figure className={`gallery-image ${className}`} key={id}>
                {afterSource ? (
                  <BeforeAfterSlider
                    afterSource={afterSource}
                    alt={alt}
                    beforeSource={source}
                  />
                ) : (
                  <img src={source} alt={alt} loading="lazy" />
                )}
                <figcaption>{alt}</figcaption>
              </figure>
            ))}
        </div>
        {!loading && !error && items.length > visibleCount && (
          <button
            className="button button--gallery-more"
            onClick={() =>
              setVisibleCount((count) => Math.min(count + 4, items.length))
            }
            type="button"
          >
            See more <ArrowDown size={16} />
          </button>
        )}
        {loading && <p className="gallery-status">Loading portfolio…</p>}
        {!loading && error && (
          <p className="gallery-status gallery-status--error" role="alert">
            Portfolio could not be loaded: {error}
          </p>
        )}
        {!loading && !error && items.length === 0 && (
          <p className="gallery-status">
            No portfolio items have been added yet.
          </p>
        )}
      </div>
    </section>
  );
}

function Admin() {
  const [session, setSession] = useState(null);
  const [checkingSession, setCheckingSession] = useState(true);
  const [sessionError, setSessionError] = useState("");
  const [login, setLogin] = useState({ username: "", password: "" });
  const [draftItems, setDraftItems] = useState([]);
  const [privateRecords, setPrivateRecords] = useState([]);
  const [recordsLoading, setRecordsLoading] = useState(false);
  const [recordsError, setRecordsError] = useState("");
  const [newItem, setNewItem] = useState({
    source: "",
    afterSource: "",
    alt: "",
  });
  const [newImageFile, setNewImageFile] = useState(null);
  const [newAfterImageFile, setNewAfterImageFile] = useState(null);
  const [adminError, setAdminError] = useState("");
  const [adminMessage, setAdminMessage] = useState("");
  const [working, setWorking] = useState(false);
  const beforeFileInput = useRef(null);
  const afterFileInput = useRef(null);

  useEffect(() => {
    let active = true;

    apiRequest("/api/admin/session")
      .then((result) => {
        if (active) {
          setSession(result);
        }
      })
      .catch((error) => {
        if (active) {
          setSessionError(error.message);
        }
      })
      .finally(() => {
        if (active) {
          setCheckingSession(false);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!session?.authenticated) {
      return undefined;
    }

    let active = true;
    apiRequest("/api/portfolio")
      .then(({ items }) => {
        if (active) {
          setDraftItems(items);
          setAdminError("");
        }
      })
      .catch((error) => {
        if (active) {
          setAdminError(error.message);
        }
      });

    return () => {
      active = false;
    };
  }, [session?.authenticated]);

  useEffect(() => {
    if (!session?.authenticated) {
      setPrivateRecords([]);
      return undefined;
    }

    let active = true;
    setRecordsLoading(true);
    setRecordsError("");
    apiRequest("/api/admin/records")
      .then(({ records }) => {
        if (active) {
          setPrivateRecords(records);
        }
      })
      .catch((error) => {
        if (active) {
          setRecordsError(error.message);
        }
      })
      .finally(() => {
        if (active) {
          setRecordsLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [session?.authenticated]);

  async function handleLogin(event) {
    event.preventDefault();
    setWorking(true);
    setAdminError("");
    setAdminMessage("");

    try {
      const result = await apiRequest("/api/admin/login", {
        method: "POST",
        body: JSON.stringify(login),
      });
      setSession(result);
      setLogin({ username: "", password: "" });
    } catch (error) {
      setAdminError(error.message);
    } finally {
      setWorking(false);
    }
  }

  async function handleLogout() {
    setWorking(true);
    setAdminError("");
    setAdminMessage("");

    try {
      const result = await apiRequest("/api/admin/logout", {
        method: "POST",
        body: JSON.stringify({}),
      });
      setSession({ configured: true, ...result });
      setDraftItems([]);
      setPrivateRecords([]);
    } catch (error) {
      setAdminError(error.message);
    } finally {
      setWorking(false);
    }
  }

  function updateDraftItem(id, field, value) {
    setDraftItems((items) =>
      items.map((item) =>
        item.id === id ? { ...item, [field]: value } : item,
      ),
    );
    setAdminMessage("");
  }

  async function savePortfolio(event) {
    event.preventDefault();
    setWorking(true);
    setAdminError("");
    setAdminMessage("");

    try {
      const result = await apiRequest("/api/admin/portfolio", {
        method: "PUT",
        body: JSON.stringify({ items: draftItems }),
      });
      setDraftItems(result.items);
      window.dispatchEvent(
        new CustomEvent("admc-portfolio-updated", { detail: result.items }),
      );
      setAdminMessage("Portfolio saved.");
    } catch (error) {
      setAdminError(error.message);
    } finally {
      setWorking(false);
    }
  }

  async function addPortfolioItem(event) {
    event.preventDefault();
    setWorking(true);
    setAdminError("");
    setAdminMessage("");

    try {
      let source = newItem.source.trim();
      let afterSource = newItem.afterSource.trim();
      if (newImageFile) {
        source = await uploadPortfolioImage(newImageFile);
      }
      if (!source) {
        throw new Error("Choose or upload a before image.");
      }
      if (newAfterImageFile) {
        afterSource = await uploadPortfolioImage(newAfterImageFile);
      }

      setDraftItems((items) => [
        ...items,
        {
          id: createPortfolioId(),
          source,
          afterSource: afterSource || null,
          alt: newItem.alt.trim(),
          className: "gallery-image--chair",
        },
      ]);
      setNewItem({ source: "", afterSource: "", alt: "" });
      setNewImageFile(null);
      setNewAfterImageFile(null);
      if (beforeFileInput.current) {
        beforeFileInput.current.value = "";
      }
      if (afterFileInput.current) {
        afterFileInput.current.value = "";
      }
      setAdminMessage(
        afterSource
          ? "Before/after comparison added to the draft. Save the portfolio to publish it."
          : "Item added to the draft. Add an after image for a comparison, then save the portfolio.",
      );
    } catch (error) {
      setAdminError(error.message);
    } finally {
      setWorking(false);
    }
  }

  async function deletePrivateRecord(record) {
    if (
      !window.confirm(
        `Permanently delete this ${record.kind === "appointment" ? "appointment request" : "patient card"}?`,
      )
    ) {
      return;
    }
    setWorking(true);
    setRecordsError("");
    try {
      await apiRequest(`/api/admin/records/${record.id}`, {
        method: "DELETE",
      });
      setPrivateRecords((records) =>
        records.filter((item) => item.id !== record.id),
      );
    } catch (error) {
      setRecordsError(error.message);
    } finally {
      setWorking(false);
    }
  }

  async function approveAppointment(record) {
    if (
      !window.confirm(
        `Approve the appointment request from ${record.payload.name}? The SMS will only be sent after you open the draft and tap Send in your messaging app.`,
      )
    ) {
      return;
    }
    setWorking(true);
    setRecordsError("");
    try {
      await apiRequest(`/api/admin/records/${record.id}/approve`, {
        method: "POST",
        body: JSON.stringify({}),
      });
      setPrivateRecords((records) =>
        records.map((item) =>
          item.id === record.id ? { ...item, status: "approved" } : item,
        ),
      );
    } catch (error) {
      setRecordsError(error.message);
    } finally {
      setWorking(false);
    }
  }

  return (
    <section className="section admin-section" id="admin">
      <div className="container admin-panel">
        <div className="admin-copy">
          <p className="eyebrow">CLINIC ADMINISTRATION</p>
          <h2>
            Admin <span>access.</span>
          </h2>
          <p>
            Sign in to review appointment requests and patient cards, and to
            manage the public portfolio. Private records are encrypted at rest.
          </p>
        </div>
        <div className="admin-access">
          {checkingSession && (
            <p className="admin-state">Checking admin access…</p>
          )}
          {sessionError && (
            <p className="admin-state admin-state--error" role="alert">
              Could not connect to the server: {sessionError}
            </p>
          )}
          {!checkingSession && session && !session.configured && (
            <p className="admin-state" role="status">
              Admin login is not configured. Copy <code>.env.example</code> to{" "}
              <code>.env</code>, set the admin username, a 12-character
              password, and a 32-character session secret, then restart the
              server.
            </p>
          )}
          {session?.configured && !session.authenticated && (
            <form className="admin-login-form" onSubmit={handleLogin}>
              <h3>Admin sign in</h3>
              <label>
                Username
                <input
                  autoComplete="username"
                  name="username"
                  onChange={(event) =>
                    setLogin({ ...login, username: event.target.value })
                  }
                  required
                  value={login.username}
                />
              </label>
              <label>
                Password
                <input
                  autoComplete="current-password"
                  name="password"
                  onChange={(event) =>
                    setLogin({ ...login, password: event.target.value })
                  }
                  required
                  type="password"
                  value={login.password}
                />
              </label>
              <button className="button" disabled={working} type="submit">
                {working ? "Signing in…" : "Sign in"}
                <ArrowRight size={16} />
              </button>
            </form>
          )}
          {session?.authenticated && (
            <div className="admin-session">
              <span>
                <ShieldCheck size={17} /> Signed in to portfolio management
              </span>
              <button
                className="text-link text-link--green"
                disabled={working}
                onClick={handleLogout}
                type="button"
              >
                Sign out
              </button>
            </div>
          )}
          {adminError && !session?.authenticated && (
            <p className="admin-state admin-state--error" role="alert">
              {adminError}
            </p>
          )}
          {adminMessage && !session?.authenticated && (
            <p className="admin-state admin-state--success" role="status">
              {adminMessage}
            </p>
          )}
        </div>
        {session?.authenticated && (
          <div className="admin-editor">
            <section
              className="admin-records"
              aria-labelledby="admin-records-title"
            >
              <div className="admin-editor-heading">
                <div>
                  <h3 id="admin-records-title">Clinic dashboard</h3>
                  <p>
                    Appointment requests and patient cards are private and only
                    available while signed in.
                  </p>
                </div>
              </div>
              {recordsLoading && (
                <p className="admin-state" role="status">
                  Loading private records…
                </p>
              )}
              {recordsError && (
                <p className="admin-state admin-state--error" role="alert">
                  Could not load private records: {recordsError}
                </p>
              )}
              {!recordsLoading && !recordsError && (
                <div className="admin-record-groups">
                  {["appointment", "patient-card"].map((kind) => {
                    const records = privateRecords.filter(
                      (record) => record.kind === kind,
                    );
                    return (
                      <section className="admin-record-group" key={kind}>
                        <h4>
                          {kind === "appointment"
                            ? "Appointment requests"
                            : "Patient cards"}{" "}
                          <span>{records.length}</span>
                        </h4>
                        {records.length === 0 ? (
                          <p className="admin-record-empty">
                            No{" "}
                            {kind === "appointment"
                              ? "appointment requests"
                              : "patient cards"}{" "}
                            yet.
                          </p>
                        ) : (
                          <div className="admin-record-list">
                            {records.map((record) => (
                              <article className="admin-record" key={record.id}>
                                <div className="admin-record-heading">
                                  <div>
                                    <h5>{record.payload.name}</h5>
                                    <a href={`tel:${record.payload.phone}`}>
                                      {record.payload.phone}
                                    </a>
                                  </div>
                                  <div className="admin-record-actions">
                                    {kind === "appointment" &&
                                      record.status !== "approved" && (
                                        <button
                                          className="button button--small admin-approve"
                                          disabled={working}
                                          onClick={() =>
                                            approveAppointment(record)
                                          }
                                          type="button"
                                        >
                                          Approve
                                        </button>
                                      )}
                                    {kind === "appointment" &&
                                      record.status === "approved" && (
                                        <a
                                          className="button button--small admin-sms-link"
                                          href={appointmentSmsDraft(
                                            record.payload,
                                          )}
                                        >
                                          Open SMS draft
                                        </a>
                                      )}
                                    {kind === "patient-card" && (
                                      <a
                                        className="button button--small admin-sms-link"
                                        href={patientCardSmsDraft(
                                          record.payload,
                                        )}
                                      >
                                        Text client
                                      </a>
                                    )}
                                    <button
                                      className="admin-remove"
                                      disabled={working}
                                      onClick={() =>
                                        deletePrivateRecord(record)
                                      }
                                      type="button"
                                    >
                                      Delete
                                    </button>
                                  </div>
                                </div>
                                {kind === "appointment" &&
                                  record.status === "approved" && (
                                    <p className="admin-sms-note">
                                      Draft addressed to the client. Tap Send in
                                      your messaging app to deliver it.
                                    </p>
                                  )}
                                {kind === "patient-card" && (
                                  <p className="admin-sms-note">
                                    Draft addressed to the client. Tap Send in
                                    your messaging app to deliver it.
                                  </p>
                                )}
                                <p className="admin-record-date">
                                  Received{" "}
                                  {new Date(record.createdAt).toLocaleString()}
                                </p>
                                {kind === "appointment" ? (
                                  <dl className="admin-record-details">
                                    <div>
                                      <dt>Requested service</dt>
                                      <dd>{record.payload.service}</dd>
                                    </div>
                                    <div>
                                      <dt>Preferred date</dt>
                                      <dd>
                                        {record.payload.preferredDate ||
                                          "Flexible"}
                                      </dd>
                                    </div>
                                    {record.payload.message && (
                                      <div>
                                        <dt>Note</dt>
                                        <dd>{record.payload.message}</dd>
                                      </div>
                                    )}
                                  </dl>
                                ) : (
                                  <details className="admin-card-details">
                                    <summary>View patient card details</summary>
                                    <dl className="admin-record-details">
                                      <div>
                                        <dt>Address</dt>
                                        <dd>{record.payload.address}</dd>
                                      </div>
                                      <div>
                                        <dt>Date of birth</dt>
                                        <dd>{record.payload.dateOfBirth}</dd>
                                      </div>
                                      <div>
                                        <dt>Selected plan</dt>
                                        <dd>
                                          {record.payload.plan
                                            ? `${record.payload.plan.label} — ${formatNaira(record.payload.plan.amountNaira)}`
                                            : "Plan not recorded"}
                                        </dd>
                                      </div>
                                      <div>
                                        <dt>Payment</dt>
                                        <dd>Awaiting manual verification</dd>
                                      </div>
                                      {[
                                        ["Occupation", "occupation"],
                                        ["Religion", "religion"],
                                        ["Tribe", "tribe"],
                                      ].map(([label, field]) =>
                                        record.payload[field] ? (
                                          <div key={field}>
                                            <dt>{label}</dt>
                                            <dd>{record.payload[field]}</dd>
                                          </div>
                                        ) : null,
                                      )}
                                      {(record.payload.familyMembers || [])
                                        .length > 0 && (
                                        <div>
                                          <dt>Other family members</dt>
                                          <dd>
                                            <ul className="admin-family-members">
                                              {(
                                                record.payload.familyMembers ||
                                                []
                                              ).map((member, index) => (
                                                <li
                                                  key={`${index}-${member.name}`}
                                                >
                                                  <strong>{member.name}</strong>{" "}
                                                  — DOB {member.dateOfBirth}
                                                  {member.medicalHistory
                                                    ? ` — ${member.medicalHistory}`
                                                    : ""}
                                                </li>
                                              ))}
                                            </ul>
                                          </dd>
                                        </div>
                                      )}
                                      <div>
                                        <dt>Medical history</dt>
                                        <dd>
                                          {record.payload.medicalHistory.length
                                            ? record.payload.medicalHistory
                                                .map(
                                                  (item) =>
                                                    medicalHistoryLabels[item],
                                                )
                                                .join(", ")
                                            : "None selected"}
                                        </dd>
                                      </div>
                                      {record.payload.medicalHistoryDetails && (
                                        <div>
                                          <dt>History details</dt>
                                          <dd>
                                            {
                                              record.payload
                                                .medicalHistoryDetails
                                            }
                                          </dd>
                                        </div>
                                      )}
                                      {record.payload.remarks && (
                                        <div>
                                          <dt>Special remarks</dt>
                                          <dd>{record.payload.remarks}</dd>
                                        </div>
                                      )}
                                    </dl>
                                  </details>
                                )}
                              </article>
                            ))}
                          </div>
                        )}
                      </section>
                    );
                  })}
                </div>
              )}
            </section>
            <div className="admin-editor-heading">
              <div>
                <h3>Portfolio items</h3>
                <p>
                  Add matching before and after photos to create an interactive
                  comparison slider. Edits and removals are drafts until you
                  select Save portfolio.
                </p>
              </div>
              <button
                className="button"
                disabled={working}
                form="portfolio-editor"
                type="submit"
              >
                {working ? "Saving…" : "Save portfolio"}
                <Check size={16} />
              </button>
            </div>
            {adminError && (
              <p className="admin-state admin-state--error" role="alert">
                {adminError}
              </p>
            )}
            {adminMessage && (
              <p className="admin-state admin-state--success" role="status">
                {adminMessage}
              </p>
            )}
            <form id="portfolio-editor" onSubmit={savePortfolio}>
              <div className="admin-items">
                {draftItems.map((item) => (
                  <article className="admin-item" key={item.id}>
                    <div className="admin-item-preview">
                      {item.afterSource ? (
                        <BeforeAfterSlider
                          afterSource={item.afterSource}
                          alt={item.alt}
                          beforeSource={item.source}
                        />
                      ) : (
                        <img src={item.source} alt="" loading="lazy" />
                      )}
                    </div>
                    <div className="admin-item-fields">
                      <label>
                        Before image path
                        <input
                          onChange={(event) =>
                            updateDraftItem(
                              item.id,
                              "source",
                              event.target.value,
                            )
                          }
                          required
                          value={item.source}
                        />
                      </label>
                      <label>
                        After image path (optional)
                        <input
                          onChange={(event) =>
                            updateDraftItem(
                              item.id,
                              "afterSource",
                              event.target.value,
                            )
                          }
                          placeholder="Upload an after image or paste its path"
                          value={item.afterSource || ""}
                        />
                      </label>
                      <label>
                        Image description
                        <input
                          maxLength={180}
                          minLength={3}
                          onChange={(event) =>
                            updateDraftItem(item.id, "alt", event.target.value)
                          }
                          required
                          value={item.alt}
                        />
                      </label>
                    </div>
                    <button
                      aria-label={`Remove ${item.alt}`}
                      className="admin-remove"
                      onClick={() =>
                        setDraftItems((items) =>
                          items.filter((draftItem) => draftItem.id !== item.id),
                        )
                      }
                      type="button"
                    >
                      Remove
                    </button>
                  </article>
                ))}
              </div>
            </form>
            <form className="admin-add-form" onSubmit={addPortfolioItem}>
              <label>
                Before image path
                <input
                  onChange={(event) =>
                    setNewItem({ ...newItem, source: event.target.value })
                  }
                  placeholder="/images/before.jpg (optional if uploading)"
                  value={newItem.source}
                />
              </label>
              {session.storageConfigured && (
                <label>
                  Upload before image
                  <input
                    accept="image/avif,image/gif,image/jpeg,image/png,image/webp"
                    onChange={(event) =>
                      setNewImageFile(event.target.files?.[0] || null)
                    }
                    ref={beforeFileInput}
                    type="file"
                  />
                </label>
              )}
              <label>
                After image path (optional)
                <input
                  onChange={(event) =>
                    setNewItem({ ...newItem, afterSource: event.target.value })
                  }
                  placeholder="/images/after.jpg (optional if uploading)"
                  value={newItem.afterSource}
                />
              </label>
              {session.storageConfigured && (
                <label>
                  Upload after image
                  <input
                    accept="image/avif,image/gif,image/jpeg,image/png,image/webp"
                    onChange={(event) =>
                      setNewAfterImageFile(event.target.files?.[0] || null)
                    }
                    ref={afterFileInput}
                    type="file"
                  />
                </label>
              )}
              <label>
                Image description
                <input
                  maxLength={180}
                  minLength={3}
                  onChange={(event) =>
                    setNewItem({ ...newItem, alt: event.target.value })
                  }
                  required
                  value={newItem.alt}
                />
              </label>
              <button
                className="button button--small"
                disabled={working}
                type="submit"
              >
                {working ? "Uploading…" : "Add item"}
              </button>
            </form>
          </div>
        )}
      </div>
    </section>
  );
}

function Appointment() {
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState(null);
  const today = new Date().toISOString().slice(0, 10);

  async function handleSubmit(event) {
    event.preventDefault();
    if (!secureRecordTransportAvailable()) {
      setStatus({
        type: "error",
        message:
          "Patient information can only be submitted over the clinic's secure HTTPS website.",
      });
      return;
    }
    const form = event.currentTarget;
    const formData = new FormData(form);
    setSubmitting(true);
    setStatus(null);
    try {
      await apiRequest("/api/intake/appointment", {
        method: "POST",
        body: JSON.stringify({
          name: formData.get("name"),
          phone: formData.get("phone"),
          service: formData.get("service"),
          preferredDate: formData.get("date"),
          message: formData.get("message"),
          consent: formData.get("consent") === "on",
        }),
      });
      form.reset();
      setStatus({
        type: "success",
        message:
          "Your appointment request was sent. The clinic will contact you to confirm a suitable time.",
      });
    } catch (error) {
      setStatus({ type: "error", message: error.message });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="section appointment-section" id="appointment">
      <div className="container appointment-layout">
        <div className="appointment-copy">
          <p className="eyebrow eyebrow--light">YOUR NEXT STEP</p>
          <h2>
            Let’s find a time <span>for you.</span>
          </h2>
          <p>
            Tell us a little about what you need. The clinic will review your
            request and contact you to arrange a visit.
          </p>
          <div className="appointment-contact">
            <span className="contact-icon">
              <MessageCircle size={19} />
            </span>
            <span>
              <small>Prefer to message us?</small>
              <a
                href={`https://wa.me/${whatsappNumber}`}
                target="_blank"
                rel="noreferrer"
              >
                Chat with the clinic <ArrowUpRight size={15} />
              </a>
            </span>
          </div>
          <p className="appointment-disclaimer">
            Submitting a request does not confirm an appointment. The clinic
            will contact you to confirm a suitable time.
          </p>
        </div>
        <form className="appointment-form" onSubmit={handleSubmit}>
          <div className="form-heading">
            <span>
              <CalendarDays size={20} />
            </span>
            <div>
              <h3>Request a visit</h3>
              <p>Share your details to get started.</p>
            </div>
          </div>
          <label>
            Your name
            <input
              autoComplete="name"
              name="name"
              placeholder="e.g. Ada Okafor"
              required
            />
          </label>
          <label>
            Phone number
            <input
              autoComplete="tel"
              name="phone"
              placeholder="080..."
              required
              type="tel"
            />
          </label>
          <div className="form-row">
            <label>
              What can we help with?
              <select defaultValue="" name="service" required>
                <option disabled value="">
                  Choose a service
                </option>
                {services.map(({ title }) => (
                  <option key={title}>{title}</option>
                ))}
                <option>Something else</option>
              </select>
            </label>
            <label>
              Preferred date <span className="optional-label">Optional</span>
              <input min={today} name="date" type="date" />
            </label>
          </div>
          <label>
            Anything you’d like us to know?{" "}
            <span className="optional-label">Optional</span>
            <textarea name="message" placeholder="Add a short note" rows="3" />
          </label>
          <label className="form-consent">
            <input name="consent" required type="checkbox" />
            <span>
              I consent to the clinic securely storing these details to respond
              to my appointment request.
            </span>
          </label>
          {status && (
            <p
              className={`form-result form-result--${status.type}`}
              role={status.type === "error" ? "alert" : "status"}
            >
              {status.message}
            </p>
          )}
          <button
            className="button button--form"
            disabled={submitting}
            type="submit"
          >
            {submitting ? "Sending request…" : "Send appointment request"}
            <ArrowRight size={17} />
          </button>
          <p className="form-privacy">
            Your request is encrypted and visible only to authorized clinic
            staff.
          </p>
        </form>
      </div>
    </section>
  );
}

const medicalHistoryOptions = [
  ["heart-disease", "Heart disease"],
  ["hypertension", "Hypertension"],
  ["drug-allergies", "Drug allergies"],
  ["diabetes", "Diabetes"],
  ["surgeries", "Previous surgeries"],
  ["kidney-disease", "Kidney disease"],
  ["other", "Other"],
];
const medicalHistoryLabels = Object.fromEntries(medicalHistoryOptions);
const patientCardPlans = {
  individual: { label: "Individual card", amountNaira: 5000 },
  family: { label: "Family card — 6 people", amountNaira: 15000 },
  maxillofacial: {
    label: "Maxillofacial services",
    amountNaira: 10000,
  },
};

function formatNaira(amount) {
  return `₦${amount.toLocaleString("en-NG")}`;
}

function PatientCard() {
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState(null);
  const [planId, setPlanId] = useState("individual");
  const [paymentDetails, setPaymentDetails] = useState(null);
  const today = new Date().toISOString().slice(0, 10);

  function closePaymentInstructions() {
    setPaymentDetails(null);
    setStatus({
      type: "success",
      message:
        "Your request is being processed. Once payment is confirmed, your card will be sent to the phone number you provided.",
    });
  }

  useEffect(() => {
    if (!paymentDetails) {
      return undefined;
    }

    function closeOnEscape(event) {
      if (event.key === "Escape") {
        closePaymentInstructions();
      }
    }

    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [paymentDetails]);

  async function handleSubmit(event) {
    event.preventDefault();
    if (!secureRecordTransportAvailable()) {
      setStatus({
        type: "error",
        message:
          "Patient information can only be submitted over the clinic's secure HTTPS website.",
      });
      return;
    }
    const form = event.currentTarget;
    const formData = new FormData(form);
    const familyMembers =
      planId === "family"
        ? Array.from({ length: 5 }, (_, index) => {
            const memberNumber = index + 1;
            return {
              name: formData.get(`familyMember${memberNumber}Name`),
              dateOfBirth: formData.get(
                `familyMember${memberNumber}DateOfBirth`,
              ),
              medicalHistory: formData.get(
                `familyMember${memberNumber}MedicalHistory`,
              ),
            };
          })
        : [];
    setSubmitting(true);
    setStatus(null);
    try {
      const result = await apiRequest("/api/intake/patient-card", {
        method: "POST",
        body: JSON.stringify({
          planId,
          familyMembers,
          name: formData.get("name"),
          phone: formData.get("phone"),
          address: formData.get("address"),
          dateOfBirth: formData.get("dateOfBirth"),
          occupation: formData.get("occupation"),
          religion: formData.get("religion"),
          tribe: formData.get("tribe"),
          medicalHistory: formData.getAll("medicalHistory"),
          medicalHistoryDetails: formData.get("medicalHistoryDetails"),
          remarks: formData.get("remarks"),
          consent: formData.get("consent") === "on",
        }),
      });
      form.reset();
      setPaymentDetails({
        plan: result.plan,
        recordId: result.id,
      });
      setPlanId("individual");
    } catch (error) {
      setStatus({ type: "error", message: error.message });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="section patient-card-section" id="patient-card">
      <div className="container patient-card-layout">
        <div className="patient-card-intro">
          <p className="eyebrow">PATIENT REGISTRATION</p>
          <h2>
            Get your <span>patient card.</span>
          </h2>
          <p>
            Share your contact details and relevant health history before your
            visit. A staff member can assist with your card at the clinic.
          </p>
          <p className="patient-card-privacy">
            Health details are sensitive. Your submission is encrypted before
            storage and is available only to signed-in clinic administrators.
            Religion and tribe are optional. Do not use this form for urgent
            medical concerns.
          </p>
        </div>
        <form className="patient-card-form" onSubmit={handleSubmit}>
          <fieldset className="patient-card-plans">
            <legend>Choose your card or service</legend>
            <div className="patient-card-plan-options">
              {Object.entries(patientCardPlans).map(
                ([value, { label, amountNaira }]) => (
                  <label
                    className={`patient-card-plan${planId === value ? " patient-card-plan--selected" : ""}`}
                    key={value}
                  >
                    <input
                      checked={planId === value}
                      name="planId"
                      onChange={() => setPlanId(value)}
                      required
                      type="radio"
                      value={value}
                    />
                    <span>
                      <strong>{label}</strong>
                      <span>{formatNaira(amountNaira)}</span>
                    </span>
                  </label>
                ),
              )}
            </div>
          </fieldset>
          <div className="form-heading">
            <span>
              <ShieldCheck size={20} />
            </span>
            <div>
              <h3>Patient details</h3>
              <p>Fields marked optional can be left blank.</p>
            </div>
          </div>
          <div className="patient-card-fields">
            <label>
              Full name
              <input autoComplete="name" maxLength="120" name="name" required />
            </label>
            <label>
              Phone number
              <input
                autoComplete="tel"
                maxLength="40"
                name="phone"
                required
                type="tel"
              />
            </label>
            <label className="patient-card-fields__wide">
              Address
              <input
                autoComplete="street-address"
                maxLength="300"
                name="address"
                required
              />
            </label>
            <label>
              Date of birth
              <input max={today} name="dateOfBirth" required type="date" />
            </label>
            <label>
              Occupation <span className="optional-label">Optional</span>
              <input maxLength="120" name="occupation" />
            </label>
            <label>
              Religion <span className="optional-label">Optional</span>
              <input maxLength="100" name="religion" />
            </label>
            <label>
              Tribe <span className="optional-label">Optional</span>
              <input maxLength="100" name="tribe" />
            </label>
          </div>
          {planId === "family" && (
            <fieldset className="family-card-members">
              <legend>
                Five other family members (the main patient above makes six)
              </legend>
              <div className="family-card-member-list">
                {Array.from({ length: 5 }, (_, index) => {
                  const memberNumber = index + 1;
                  return (
                    <div className="family-card-member" key={memberNumber}>
                      <h4>Family member {memberNumber + 1}</h4>
                      <label>
                        Full name
                        <input
                          maxLength="120"
                          name={`familyMember${memberNumber}Name`}
                          required
                        />
                      </label>
                      <label>
                        Date of birth
                        <input
                          max={today}
                          name={`familyMember${memberNumber}DateOfBirth`}
                          required
                          type="date"
                        />
                      </label>
                      <label className="family-card-member__history">
                        Relevant medical history{" "}
                        <span className="optional-label">Optional</span>
                        <textarea
                          maxLength="1000"
                          name={`familyMember${memberNumber}MedicalHistory`}
                          placeholder="Allergies, conditions, surgeries, or none"
                          rows="2"
                        />
                      </label>
                    </div>
                  );
                })}
              </div>
            </fieldset>
          )}
          <fieldset className="medical-history">
            <legend>Previous medical history</legend>
            <div className="medical-history-options">
              {medicalHistoryOptions.map(([value, label]) => (
                <label key={value}>
                  <input name="medicalHistory" type="checkbox" value={value} />
                  <span>{label}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <label className="patient-card-label">
            Additional details (for example allergy or surgery details)
            <textarea
              maxLength="1500"
              name="medicalHistoryDetails"
              placeholder="Add relevant details or write none"
              rows="3"
            />
          </label>
          <label className="patient-card-label">
            Special remarks <span className="optional-label">Optional</span>
            <textarea maxLength="1500" name="remarks" rows="3" />
          </label>
          <label className="form-consent">
            <input name="consent" required type="checkbox" />
            <span>
              I confirm these details are accurate and consent to the clinic
              securely storing them for patient care and processing my selected
              card or service request.
            </span>
          </label>
          {status && (
            <p
              className={`form-result form-result--${status.type}`}
              role={status.type === "error" ? "alert" : "status"}
            >
              {status.message}
            </p>
          )}
          <button
            className="button button--form"
            disabled={submitting}
            type="submit"
          >
            {submitting ? "Submitting securely…" : "Submit card request"}
            <ArrowRight size={17} />
          </button>
          <p className="form-privacy">
            After submission, payment instructions will show. Payment is
            verified manually by the clinic.
          </p>
        </form>
      </div>
      {paymentDetails && (
        <div className="payment-modal-backdrop">
          <section
            aria-labelledby="payment-modal-title"
            aria-modal="true"
            className="payment-modal"
            role="dialog"
          >
            <button
              aria-label="Close payment instructions"
              autoFocus
              className="payment-modal-close"
              onClick={closePaymentInstructions}
              type="button"
            >
              <X size={20} />
            </button>
            <p className="eyebrow">PAYMENT INSTRUCTIONS</p>
            <h3 id="payment-modal-title">Complete your payment</h3>
            <p className="payment-modal-plan">{paymentDetails.plan.label}</p>
            <p className="payment-modal-amount">
              {formatNaira(paymentDetails.plan.amountNaira)}
            </p>
            <dl className="payment-account-details">
              <div>
                <dt>Bank</dt>
                <dd>Moniepoint</dd>
              </div>
              <div>
                <dt>Account number</dt>
                <dd className="payment-account-number">5631094223</dd>
              </div>
              <div>
                <dt>Account name</dt>
                <dd>Asabar Dental and Maxillofacial Clinic</dd>
              </div>
            </dl>
            <p className="payment-modal-note">
              Use the patient’s name and phone number as the transfer narration.
              Payment is not confirmed by this form; the clinic will verify the
              transfer manually.
            </p>
            <p className="payment-modal-confirmation">
              Your request is being processed. Once payment is confirmed, your
              card will be sent to the phone number you provided.
            </p>
            <p className="payment-modal-reference">
              Request reference:{" "}
              <strong>
                {paymentDetails.recordId.slice(0, 8).toUpperCase()}
              </strong>
            </p>
            <button
              className="button button--form"
              onClick={closePaymentInstructions}
              type="button"
            >
              Done
              <Check size={17} />
            </button>
          </section>
        </div>
      )}
    </section>
  );
}

function Visit() {
  return (
    <section className="section visit-section" id="contact">
      <div className="container visit-layout">
        <div className="visit-copy">
          <p className="eyebrow">COME VISIT US</p>
          <h2>
            Find us in <span>Asaba.</span>
          </h2>
          <p>
            We’re on the second floor of Amadubem Plaza, beside Konwea Plaza.
          </p>
          <div className="visit-address">
            <span className="visit-icon">
              <MapPin size={20} />
            </span>
            <span>
              <strong>Asabar Dental &amp; Maxillofacial Clinic</strong>
              <small>{clinicAddress}</small>
            </span>
          </div>
          <div className="visit-actions">
            <a
              className="button"
              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(clinicAddress)}`}
              target="_blank"
              rel="noreferrer"
            >
              Open in Google Maps <ArrowUpRight size={16} />
            </a>
            <a className="phone-link" href={`tel:${clinicPhone}`}>
              <span>
                <Clock3 size={16} />
              </span>{" "}
              Call {clinicPhone}
            </a>
          </div>
          <div className="visit-contact-details">
            <p>
              <Clock3 size={16} />
              <span>
                <strong>Opening hours</strong>Monday–Saturday, 8:00 AM–5:30 PM
              </span>
            </p>
            <p>
              <Mail size={16} />
              <span>
                <strong>Email</strong>
                <a href={`mailto:${clinicEmail}`}>{clinicEmail}</a>
              </span>
            </p>
          </div>
        </div>
        <a
          className="visit-photo"
          href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(clinicAddress)}`}
          target="_blank"
          rel="noreferrer"
          aria-label="Search for the clinic on Google Maps"
        >
          <img
            src="/images/amadubem-plaza.webp"
            alt="Amadubem Plaza in Asaba"
            loading="lazy"
          />
          <span className="visit-photo-label">
            <MapPin size={17} /> Amadubem Plaza <ArrowUpRight size={16} />
          </span>
        </a>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <>
      <footer className="site-footer">
        <div className="container footer-main">
          <a className="brand brand--footer" href={sitePaths.home}>
            <img src="/images/admc-logo.webp" alt="" loading="lazy" />
            <span className="brand-name">
              <strong>ASABAR DENTAL</strong>
              <span>&amp; MAXILLOFACIAL CLINIC</span>
            </span>
          </a>
          <p>Dental and oral &amp; maxillofacial care in Asaba, Delta State.</p>
          <div className="footer-links">
            <a href={sitePaths.services}>Services</a>
            <a href={sitePaths.about}>About</a>
            <a href={sitePaths.portfolio}>Portfolio</a>
            <a href={sitePaths.patientCard}>Get your card</a>
            <a href={sitePaths.appointment}>Request a visit</a>
            <a href={sitePaths.contact}>Find us</a>
            <a href="/admin">Admin login</a>
            <a href={`tel:${clinicPhone}`}>Call the clinic</a>
          </div>
        </div>
        <div className="container footer-bottom">
          <span>
            © {new Date().getFullYear()} Asabar Dental &amp; Maxillofacial
            Clinic
          </span>
          <span className="footer-registration">
            CAC Registration: BN 3047846
          </span>
          <a href={sitePaths.home}>
            Back to top <ArrowUpRight size={14} />
          </a>
        </div>
      </footer>
      <a
        className="floating-whatsapp"
        href={`https://wa.me/${whatsappNumber}`}
        target="_blank"
        rel="noreferrer"
        aria-label="Chat with ADMC on WhatsApp"
      >
        <MessageCircle size={21} />
      </a>
    </>
  );
}

function HomePage() {
  return (
    <>
      <Hero />
      <Services />
      <Clinic />
    </>
  );
}

function PageTransition() {
  return (
    <div aria-label="Loading page" className="page-transition" role="status">
      <div aria-hidden="true" className="page-skeleton">
        <div className="page-skeleton-header">
          <span className="page-skeleton-block page-skeleton-logo" />
          <div className="page-skeleton-nav">
            <span className="page-skeleton-block" />
            <span className="page-skeleton-block" />
            <span className="page-skeleton-block" />
            <span className="page-skeleton-block" />
          </div>
        </div>
        <div className="page-skeleton-hero">
          <div className="page-skeleton-copy">
            <span className="page-skeleton-block page-skeleton-eyebrow" />
            <span className="page-skeleton-block page-skeleton-title" />
            <span className="page-skeleton-block page-skeleton-line" />
            <span className="page-skeleton-block page-skeleton-line page-skeleton-line--short" />
            <span className="page-skeleton-block page-skeleton-button" />
          </div>
          <span className="page-skeleton-block page-skeleton-image" />
        </div>
        <div className="page-skeleton-cards">
          {Array.from({ length: 3 }, (_, index) => (
            <div className="page-skeleton-card" key={index}>
              <span className="page-skeleton-block page-skeleton-card-icon" />
              <span className="page-skeleton-block page-skeleton-line" />
              <span className="page-skeleton-block page-skeleton-line page-skeleton-line--short" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function App() {
  const [path, setPath] = useState(
    () => window.location.pathname.replace(/\/+$/, "") || "/",
  );
  const [transitioning, setTransitioning] = useState(false);
  const navigationTimers = useRef({ change: null, finish: null });
  const pageTitles = {
    "/": "Home",
    "/about": "About",
    "/services": "Services",
    [sitePaths.portfolio]: "Portfolio",
    [sitePaths.patientCard]: "Get your card",
    [sitePaths.appointment]: "Request a visit",
    [sitePaths.contact]: "Contact",
    "/admin": "Admin",
  };

  useEffect(() => {
    document.title = `${pageTitles[path] || "Home"} | Asabar Dental & Maxillofacial Clinic`;
  }, [path]);

  useEffect(() => {
    const scrollToCurrentSection = () => {
      const sectionId =
        path === "/about"
          ? "about"
          : path === "/services"
            ? "services"
            : window.location.hash.slice(1);
      if (sectionId) {
        window.requestAnimationFrame(() => {
          document.getElementById(sectionId)?.scrollIntoView();
        });
      }
    };

    scrollToCurrentSection();
  }, [path]);

  useEffect(() => {
    function handleInternalNavigation(event) {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }

      const anchor =
        event.target instanceof Element
          ? event.target.closest("a[href]")
          : null;
      if (
        !anchor ||
        anchor.hasAttribute("download") ||
        (anchor.target && anchor.target !== "_self")
      ) {
        return;
      }

      const destination = new URL(anchor.href, window.location.href);
      if (destination.origin !== window.location.origin) {
        return;
      }

      const currentPath = window.location.pathname.replace(/\/+$/, "") || "/";
      const destinationPath = destination.pathname.replace(/\/+$/, "") || "/";
      if (currentPath === destinationPath) {
        if (!destination.hash) {
          event.preventDefault();
          window.scrollTo(0, 0);
        }
        return;
      }

      event.preventDefault();
      window.clearTimeout(navigationTimers.current.change);
      window.clearTimeout(navigationTimers.current.finish);
      setTransitioning(true);
      navigationTimers.current.change = window.setTimeout(() => {
        window.history.pushState(
          {},
          "",
          `${destination.pathname}${destination.search}${destination.hash}`,
        );
        setPath(destinationPath);
        if (!destination.hash) {
          window.scrollTo(0, 0);
        }
        navigationTimers.current.finish = window.setTimeout(
          () => setTransitioning(false),
          700,
        );
      }, 360);
    }

    function handleHistoryNavigation() {
      window.clearTimeout(navigationTimers.current.change);
      window.clearTimeout(navigationTimers.current.finish);
      setTransitioning(false);
      setPath(window.location.pathname.replace(/\/+$/, "") || "/");
      if (!window.location.hash) {
        window.scrollTo(0, 0);
      }
    }

    document.addEventListener("click", handleInternalNavigation);
    window.addEventListener("popstate", handleHistoryNavigation);
    return () => {
      document.removeEventListener("click", handleInternalNavigation);
      window.removeEventListener("popstate", handleHistoryNavigation);
      window.clearTimeout(navigationTimers.current.change);
      window.clearTimeout(navigationTimers.current.finish);
    };
  }, []);

  if (path === "/admin") {
    return (
      <>
        <main className="admin-page">
          <a className="admin-return-link" href={sitePaths.home}>
            Back to clinic website
          </a>
          <Admin />
        </main>
        {transitioning && <PageTransition />}
      </>
    );
  }

  const pageComponents = {
    "/": HomePage,
    "/about": HomePage,
    "/services": HomePage,
    [sitePaths.portfolio]: Portfolio,
    [sitePaths.patientCard]: PatientCard,
    [sitePaths.appointment]: Appointment,
    [sitePaths.contact]: Visit,
  };
  const Page = pageComponents[path] || Hero;

  return (
    <>
      <Header />
      <main>
        <Page />
      </main>
      <Footer />
      {transitioning && <PageTransition />}
    </>
  );
}

createRoot(document.getElementById("root")).render(<App />);
