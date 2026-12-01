import { ArrowRight, CheckCircle2 } from 'lucide-react'
import { useEffect } from 'react'
import { Link, useLocation } from 'react-router-dom'
import DashboardPreview from '../components/DashboardPreview'
import Footer from '../components/Footer'
import Navbar from '../components/Navbar'
import SectionHeading from '../components/SectionHeading'
import {
  audiences,
  benefits,
  complaintCategories,
  features,
} from '../data/landingContent'
import Button from '../components/Button'

const steps = [
  [
    '01',
    'Submit Your Complaint',
    'Log in to FixIt-UBS, select a complaint category, and explain the issue you are experiencing.',
  ],
  [
    '02',
    'Supervisor Assignment',
    'The category routes the complaint to its team Supervisor, who assigns it to a Staff Member.',
  ],
  [
    '03',
    'Resolve and Track',
    'The assigned Staff Member works on the complaint and records its resolution for the Student, Supervisor, and Admin.',
  ],
]

export default function LandingPage() {
  const location = useLocation()

  useEffect(() => {
    if (location.pathname !== '/') return

    if (!location.hash) {
      window.scrollTo({ top: 0, behavior: 'smooth' })
      return
    }

    const section = document.getElementById(location.hash.slice(1))
    section?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [location.hash, location.key, location.pathname])

  return (
    <>
      <Navbar />
      <main>
        <section className="overflow-hidden bg-white">
          <div className="mx-auto grid max-w-7xl items-center gap-14 px-5 py-16 sm:py-24 lg:grid-cols-2 lg:px-8">
            <div>
              <p className="mb-5 text-xs font-bold tracking-[0.18em] text-[#C62828]">
                UBS DEPARTMENT COMPLAINT PORTAL
              </p>
              <h1 className="max-w-xl text-4xl font-bold leading-tight tracking-tight text-[#1F2937] sm:text-6xl">
                Your Voice Matters.{' '}
                <span className="text-[#C62828]">
                  Let&apos;s Improve UBS Together.
                </span>
              </h1>
              <p className="mt-6 max-w-xl text-lg leading-8 text-[#6B7280]">
                Have an issue related to your department? FixIt-UBS gives UBS
                students a clear way to submit complaints, route them to the
                relevant team Supervisor, and track progress through resolution.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link to="/login">
                  <Button>
                    Submit a Complaint <ArrowRight size={17} />
                  </Button>
                </Link>
                <a href="#how-it-works">
                  <Button variant="secondary">Learn How It Works</Button>
                </a>
              </div>
              <p className="mt-5 text-sm text-[#6B7280]">
                One department. One portal. A better way to resolve student
                concerns.
              </p>
            </div>
            <DashboardPreview />
          </div>
        </section>

        <section className="border-y border-[#E5E7EB] bg-[#FAFAFA]">
          <div className="mx-auto grid max-w-7xl gap-6 px-5 py-8 md:grid-cols-3 lg:px-8">
            {benefits.map(({ title, text, icon: Icon }) => (
              <div key={title} className="flex gap-4">
                <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-[#FFF1F1] text-[#C62828]">
                  <Icon size={20} />
                </span>
                <div>
                  <h3 className="font-semibold text-[#1F2937]">{title}</h3>
                  <p className="mt-1 text-sm leading-6 text-[#6B7280]">{text}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section id="features" className="scroll-mt-20 px-5 py-20 lg:px-8">
          <SectionHeading eyebrow="Why FixIt-UBS" title="Everything You Need to Raise a Concern">
            FixIt-UBS makes department complaint reporting more organized,
            accessible, and transparent.
          </SectionHeading>
          <div className="mx-auto mt-12 grid max-w-7xl gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {features.map(({ title, text, icon: Icon }) => (
              <div
                key={title}
                className="rounded-2xl border border-[#E5E7EB] bg-white p-6 transition-shadow hover:shadow-lg"
              >
                <span className="grid size-11 place-items-center rounded-xl bg-[#FFF1F1] text-[#C62828]">
                  <Icon size={21} />
                </span>
                <h3 className="mt-5 font-bold text-[#1F2937]">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-[#6B7280]">{text}</p>
              </div>
            ))}
          </div>
        </section>

        <section id="how-it-works" className="scroll-mt-20 bg-[#FFF1F1] px-5 py-20 lg:px-8">
          <SectionHeading eyebrow="A simple process" title="From Complaint to Resolution">
            A simple process that keeps student concerns organized.
          </SectionHeading>
          <div className="mx-auto mt-12 grid max-w-5xl gap-8 md:grid-cols-3">
            {steps.map(([number, title, text]) => (
              <div key={number} className="relative text-center">
                <span className="mx-auto grid size-14 place-items-center rounded-full bg-[#C62828] text-lg font-bold text-white">
                  {number}
                </span>
                <h3 className="mt-5 font-bold text-[#1F2937]">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-[#6B7280]">{text}</p>
              </div>
            ))}
          </div>
        </section>

        <section id="about" className="scroll-mt-20 px-5 py-20 lg:px-8">
          <SectionHeading eyebrow="Built for UBS" title="Who Is It For?">
            A focused space for students and administrators to work toward
            better departmental experiences.
          </SectionHeading>
          <div className="mx-auto mt-12 grid max-w-5xl gap-6 md:grid-cols-2">
            {audiences.map(({ title, icon: Icon, items }) => (
              <div key={title} className="rounded-2xl border border-[#E5E7EB] p-7">
                <span className="grid size-12 place-items-center rounded-xl bg-[#FFF1F1] text-[#C62828]">
                  <Icon />
                </span>
                <h3 className="mt-5 text-xl font-bold text-[#1F2937]">{title}</h3>
                <ul className="mt-5 space-y-3">
                  {items.map((item) => (
                    <li key={item} className="flex items-start gap-3 text-sm text-[#6B7280]">
                      <CheckCircle2 size={17} className="mt-0.5 shrink-0 text-[#C62828]" />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>

        <section className="bg-[#FAFAFA] px-5 py-20 lg:px-8">
          <SectionHeading eyebrow="Complaint categories" title="What Can You Report?">
            Select the category that best matches your concern. Each category
            is automatically routed to its team Supervisor.
          </SectionHeading>
          <div className="mx-auto mt-12 grid max-w-7xl gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {complaintCategories.map(({ title, text, icon: Icon }) => (
              <div key={title} className="flex gap-4 rounded-xl border border-[#E5E7EB] bg-white p-5">
                <Icon className="shrink-0 text-[#C62828]" size={21} />
                <div>
                  <h3 className="font-semibold text-[#1F2937]">{title}</h3>
                  <p className="mt-1 text-sm text-[#6B7280]">{text}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="px-5 py-20 text-center lg:px-8">
          <div className="mx-auto max-w-2xl rounded-3xl bg-[#FFF1F1] px-6 py-14">
            <h2 className="text-3xl font-bold text-[#1F2937]">
              Have a Concern About UBS?
            </h2>
            <p className="mx-auto mt-4 max-w-lg text-[#6B7280]">
              Make your voice heard. Submit your complaint through FixIt-UBS
              and follow its progress in one place.
            </p>
            <Link to="/signup" className="mt-7 inline-flex">
              <Button>
                Get Started <ArrowRight size={17} />
              </Button>
            </Link>
            <p className="mt-4 text-sm text-[#6B7280]">
              Already registered?{' '}
              <Link to="/login" className="font-semibold text-[#C62828]">
                Log in
              </Link>
            </p>
          </div>
        </section>
      </main>
      <Footer />
    </>
  )
}
