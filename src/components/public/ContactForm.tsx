"use client";

import React, { useState } from "react";

export function ContactForm() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [topic, setTopic] = useState("Hub Partnership");
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState<string | null>(null);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !email.trim() || message.trim().length < 10) {
      setStatus(
        "Please fill in your name, email, and a message (at least 10 characters)."
      );
      return;
    }
    const subject = encodeURIComponent(`[CrowdCarry ${topic}] Inquiry from ${name}`);
    const body = encodeURIComponent(
      `From: ${name} (${email})\nTopic: ${topic}\n\n${message}`
    );
    setStatus(
      "Opening your email client to send your inquiry to support@crowdcarry.ng."
    );
    window.location.href = `mailto:support@crowdcarry.ng?subject=${subject}&body=${body}`;
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4"
    >
      <h2 className="text-lg font-bold text-slate-900">Send a Message</h2>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="contact-name"
            className="mb-1 block text-xs font-medium text-slate-700"
          >
            Full Name
          </label>
          <input
            id="contact-name"
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Laju Adeyemi"
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-[#0b6e4f] focus:outline-none focus:ring-2 focus:ring-[#0b6e4f]/20"
          />
        </div>
        <div>
          <label
            htmlFor="contact-email"
            className="mb-1 block text-xs font-medium text-slate-700"
          >
            Email Address
          </label>
          <input
            id="contact-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.ng"
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-[#0b6e4f] focus:outline-none focus:ring-2 focus:ring-[#0b6e4f]/20"
          />
        </div>
      </div>

      <div>
        <label
          htmlFor="contact-topic"
          className="mb-1 block text-xs font-medium text-slate-700"
        >
          Topic
        </label>
        <select
          id="contact-topic"
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#0b6e4f] focus:outline-none focus:ring-2 focus:ring-[#0b6e4f]/20"
        >
          <option>Hub Partnership</option>
          <option>Merchant Volume Shipping</option>
          <option>Carrier Onboarding Support</option>
          <option>Compliance &amp; Legal</option>
        </select>
      </div>

      <div>
        <label
          htmlFor="contact-message"
          className="mb-1 block text-xs font-medium text-slate-700"
        >
          Message
        </label>
        <textarea
          id="contact-message"
          rows={5}
          required
          minLength={10}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Tell us about your hub location, shipping volume, or question..."
          className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-[#0b6e4f] focus:outline-none focus:ring-2 focus:ring-[#0b6e4f]/20"
        />
      </div>

      {status && (
        <p
          role="status"
          aria-live="polite"
          className="rounded-xl bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-900"
        >
          {status}
        </p>
      )}

      <button
        type="submit"
        className="rounded-xl bg-[#0b6e4f] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#095940] focus:outline-none focus:ring-2 focus:ring-[#0b6e4f]"
      >
        Compose Inquiry Email
      </button>
    </form>
  );
}
