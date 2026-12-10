'use client';

import React, { useState } from 'react';
import { CheckCircle2, Clock, Mail, MapPin, Phone, Send } from 'lucide-react';
import { BreadcrumbBanner } from '@/components/storefront/BreadcrumbBanner';
import { ContactMapSection } from '@/components/storefront/ContactMapSection';

export function ContactPageClient({ mapsApiKey }: { mapsApiKey: string }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [topic, setTopic] = useState('Shade Consultation');
  const [message, setMessage] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !message.trim()) return;
    setSubmitted(true);
  };

  return (
    <div className="bg-white">
      <BreadcrumbBanner title="Contact & Boutiques" current="Contact" />

      <section className="mx-auto max-w-[1350px] px-4 py-14 sm:px-6">
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-5">
            <span className="text-xs font-bold uppercase tracking-[0.2em] text-[#EE2D7A]">
              Beauty Concierge
            </span>
            <h2 className="font-display text-4xl font-bold text-[#0C0C0C]">
              Visit Our Ghana Boutiques or Write to Our Team
            </h2>
            <p className="text-base text-[#5B5B5B]">
              Questions about shade matching, wholesale inquiries, or Ghana-wide order delivery? Our
              beauty specialists respond within one business day.
            </p>

            <div className="space-y-4 pt-2">
              {[
                {
                  icon: MapPin,
                  label: 'Accra Flagship & Kumasi Studio',
                  value: 'Osu Oxford Street, Accra · Adum Beauty Studio, Kumasi',
                },
                {
                  icon: Phone,
                  label: 'Concierge Phone',
                  value: '+233 30 555 0194 · +233 32 555 0248',
                },
                {
                  icon: Mail,
                  label: 'Care & Orders Email',
                  value: 'care@beauten.store',
                },
                {
                  icon: Clock,
                  label: 'Boutique & POS Hours',
                  value: 'Mon – Sat: 9:00 AM – 8:00 PM · Sun: 11:00 AM – 6:00 PM',
                },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.label}
                    className="flex items-start gap-4 rounded-2xl border border-[#E5E2DC] bg-[#FAF9F6] p-4"
                  >
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FFEFF2] text-[#EE2D7A]">
                      <Icon className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-[#5B5B5B]">
                        {item.label}
                      </p>
                      <p className="mt-1 text-sm font-semibold text-[#0C0C0C]">{item.value}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="rounded-3xl border border-[#E5E2DC] bg-[#FAF9F6] p-6 sm:p-10">
              {submitted ? (
                <div className="py-10 text-center">
                  <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#DCFCE7] text-[#15803D]">
                    <CheckCircle2 className="h-7 w-7" />
                  </div>
                  <h3 className="mt-4 font-display text-2xl font-bold text-[#0C0C0C]">
                    Message Received
                  </h3>
                  <p className="mt-2 text-sm text-[#5B5B5B]">
                    Thank you, {name}. Our concierge team will follow up at {email} shortly.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSubmitted(false);
                      setName('');
                      setEmail('');
                      setMessage('');
                    }}
                    className="beauten-btn-primary mt-6"
                  >
                    Send Another Note
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-5">
                  <h3 className="font-display text-2xl font-bold text-[#0C0C0C]">
                    Send a Direct Message
                  </h3>
                  <div className="grid gap-5 sm:grid-cols-2">
                    <div>
                      <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-[#5B5B5B]">
                        Your Name *
                      </label>
                      <input
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Efua Mensah"
                        className="w-full rounded-xl border border-[#DADADA] bg-white px-4 py-3 text-sm focus:border-[#EE2D7A] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-[#5B5B5B]">
                        Email Address *
                      </label>
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="efua@example.com"
                        className="w-full rounded-xl border border-[#DADADA] bg-white px-4 py-3 text-sm focus:border-[#EE2D7A] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-[#5B5B5B]">
                      Inquiry Topic
                    </label>
                    <select
                      value={topic}
                      onChange={(e) => setTopic(e.target.value)}
                      className="w-full rounded-xl border border-[#DADADA] bg-white px-4 py-3 text-sm focus:border-[#EE2D7A] focus:outline-none"
                    >
                      <option value="Shade Consultation">Shade Consultation</option>
                      <option value="Online Order Support">Online Order Support</option>
                      <option value="In-Store Appointment">In-Store Appointment</option>
                      <option value="Press & Partnerships">Press & Partnerships</option>
                    </select>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-[#5B5B5B]">
                      Message *
                    </label>
                    <textarea
                      rows={5}
                      required
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder="How can our artistry team help you?"
                      className="w-full rounded-xl border border-[#DADADA] bg-white px-4 py-3 text-sm focus:border-[#EE2D7A] focus:outline-none"
                    />
                  </div>

                  <button type="submit" className="beauten-btn-primary">
                    <Send className="h-4 w-4" />
                    <span>Send Message</span>
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </section>

      <ContactMapSection mapsApiKey={mapsApiKey} />
    </div>
  );
}
