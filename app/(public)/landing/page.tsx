import Link from 'next/link';
import Image from 'next/image';
import { ArrowRight, MapPin, Phone } from 'lucide-react';
import { SiteHeader } from '@/components/site/site-header';
import { SiteFooter } from '@/components/site/site-footer';
import { ShieldPhoto } from '@/components/site/shield-photo';
import { ClassStairs } from '@/components/site/class-stairs';
import { PhotoStrip } from '@/components/site/photo-strip';
import { AdmissionsStatus } from '@/components/site/admissions-status';
import { ADDRESS, EMAIL, HOURS, MAP_URL, PHONES } from '@/components/site/contact';

const WRAP = 'mx-auto max-w-7xl px-4 sm:px-6 lg:px-8';
const H2 = 'font-display text-4xl leading-[1.05] font-bold sm:text-5xl';

const PHOTOS = [
  { src: '/gallery-titration-pair.jpg', caption: 'Carrying out a titration' },
  { src: '/gallery-biology-lab.jpg', caption: 'Reviewing specimen jars in the biology lab' },
  { src: '/gallery-cylinder-pair.jpg', caption: 'Reading and recording a measurement' },
  { src: '/gallery-microscope-lesson.jpg', caption: 'Working through human anatomy' },
  { src: '/gallery-cylinder-solo.jpg', caption: 'Measuring liquid in a graduated cylinder' },
  { src: '/gallery-microscope-solo.jpg', caption: 'A closer look at the specimen' },
];

const SAMPLE = [
  { subject: 'Mathematics', ca: 26, exam: 58 },
  { subject: 'English Language', ca: 23, exam: 52 },
  { subject: 'Basic Science', ca: 26, exam: 60 },
  { subject: 'Digital Technology', ca: 24, exam: 47 },
];

const PORTAL = [
  { title: 'Results', text: 'See each term’s scores once the school releases them, and download the report card.' },
  { title: 'School fees', text: 'Check what is owed, pay online and keep a record of every payment.' },
  { title: 'All your children', text: 'One parent login covers every child you have in the school.' },
  { title: 'Announcements', text: 'Notices from the school reach you without waiting for a paper letter.' },
];

const STEPS = [
  { title: 'Enter a few details', text: 'Tell us who is applying and for which class.' },
  { title: 'Pay the application fee', text: 'Pay online. The amount depends on the class.' },
  { title: 'Fill and print the form', text: 'Complete it at your own pace, submit, then print your copy.' },
];

export default function LandingPage() {
  const average = SAMPLE.reduce((sum, row) => sum + row.ca + row.exam, 0) / SAMPLE.length;

  return (
    <div className="public-site min-h-screen text-base">
      <SiteHeader />
      <main>
        {/* Hero: the crest-shaped photo steps down into the ochre band on wide screens */}
        <section className="relative">
          <div className="bg-wine text-white">
            <div className={`${WRAP} grid items-center gap-10 pt-12 pb-0 lg:min-h-[600px] lg:grid-cols-[1.15fr_1fr] lg:pt-16 lg:pb-16`}>
              <div className="max-w-xl">
                <h1 className="font-display text-5xl leading-[1.02] font-bold sm:text-6xl xl:text-7xl">
                  We raise children who build, not just repeat
                </h1>
                <p className="mt-6 text-lg leading-relaxed text-white/85">
                  Laazeere Academy is a nursery, primary and secondary school in Jalingo, where young people
                  learn to make something new instead of copying what others have done.
                </p>
                <div className="mt-8 flex flex-wrap gap-3">
                  <Link
                    href="/admissions"
                    className="inline-flex h-13 items-center gap-2 rounded-full bg-ochre px-7 font-semibold text-[oklch(0.285_0.085_17)] transition-opacity hover:opacity-90"
                  >
                    Apply for admission <ArrowRight className="size-5" />
                  </Link>
                  <Link
                    href="/login"
                    className="inline-flex h-13 items-center rounded-full px-7 font-semibold text-white ring-1 ring-white/45 transition-colors ring-inset hover:bg-white/10"
                  >
                    Portal login
                  </Link>
                </div>
                <AdmissionsStatus />
              </div>
              <ShieldPhoto
                src="/gallery-microscope-pair.jpg"
                alt="Two Laazeere Academy students in lab coats, one looking into a microscope while the other takes notes"
                className="mx-auto -mb-16 w-full max-w-[420px] lg:mb-0 lg:max-w-[520px] lg:translate-y-24"
              />
            </div>
          </div>
          <div className="bg-ochre text-[oklch(0.285_0.085_17)]">
            <div className={`${WRAP} pt-28 pb-14 lg:py-16`}>
              <p className="font-display text-2xl leading-snug font-semibold sm:text-3xl lg:max-w-[52%]">
                500+ students, 30+ qualified teachers and a 98% pass rate, from Nursery to SS 3, at a WAEC and NECO centre.
              </p>
            </div>
          </div>
        </section>

        <section id="classes" className={`${WRAP} pt-20 pb-20 lg:pt-32 lg:pb-28`}>
          <h2 className={`${H2} max-w-2xl`}>Fifteen classes, one school</h2>
          <p className="mt-4 max-w-xl text-lg text-muted-foreground">
            A child can start with us at three and stay until university.
          </p>
          <div className="mt-10"><ClassStairs /></div>
        </section>

        <section id="school-life" className="bg-muted py-20 lg:py-28">
          <div className={WRAP}>
            <h2 className={`${H2} max-w-2xl`}>Science here is done by hand</h2>
            <p className="mt-4 mb-10 max-w-xl text-lg text-muted-foreground">
              Our labs give students real practice, not only theory. These are our own students at work.
            </p>
          </div>
          <PhotoStrip photos={PHOTOS} label="Students at work in the science labs" />
        </section>

        <section id="about">
          <div className="relative h-[52vw] max-h-[620px] min-h-72">
            <Image
              src="/community-group.jpg"
              alt="Laazeere Academy students in uniform on the school steps"
              fill sizes="100vw" className="object-cover object-[50%_62%]"
            />
          </div>
          <div className="bg-wine text-white">
            <div className={`${WRAP} grid gap-x-16 gap-y-10 py-16 md:grid-cols-2 lg:py-24`}>
              <div>
                <h2 className={H2}>Our vision</h2>
                <p className="mt-5 text-lg leading-relaxed text-white/85">
                  To create relevant learning opportunities, inside and outside the classroom, that help students
                  develop the knowledge, critical thinking and character to succeed in a technologically advanced world.
                </p>
              </div>
              <div>
                <h2 className={H2}>Our mission</h2>
                <p className="mt-5 text-lg leading-relaxed text-white/85">
                  To prepare every student to be a lifelong learner and a responsible citizen, ready for the
                  challenges of the future, in partnership with families and the community.
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className={`${WRAP} grid items-center gap-14 py-20 lg:grid-cols-[1fr_1.1fr] lg:gap-20 lg:py-28`}>
          <figure className="order-last lg:order-first">
            <div className="rounded-3xl bg-ochre p-5 sm:p-10">
              <div className="rounded-xl bg-white p-5 text-[oklch(0.235_0.045_17)] shadow-[0_18px_40px_-18px_oklch(0.285_0.085_17/0.55)] sm:p-7">
                <div className="flex items-center gap-3 border-b-2 border-current pb-4">
                  <Image src="/logo.png" alt="" width={40} height={48} className="h-12 w-auto" />
                  <div>
                    <p className="font-display text-xl leading-tight font-bold">Report card</p>
                    <p className="text-sm opacity-75">First term</p>
                  </div>
                </div>
                <table className="w-full text-sm tabular-nums sm:text-base">
                  <thead>
                    <tr className="text-left">
                      <th className="py-3 font-medium opacity-75">Subject</th>
                      <th className="py-3 text-right font-medium opacity-75">CA</th>
                      <th className="py-3 text-right font-medium opacity-75">Exam</th>
                      <th className="py-3 text-right font-medium opacity-75">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {SAMPLE.map(row => (
                      <tr key={row.subject} className="border-t border-black/10">
                        <td className="py-3 pr-2">{row.subject}</td>
                        <td className="py-3 text-right">{row.ca}</td>
                        <td className="py-3 text-right">{row.exam}</td>
                        <td className="py-3 text-right font-semibold">{row.ca + row.exam}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="mt-2 flex items-baseline justify-between border-t-2 border-current pt-4">
                  <span>Average</span>
                  <span className="font-display text-4xl font-bold">{average.toFixed(1)}%</span>
                </p>
              </div>
            </div>
            <figcaption className="mt-3 text-sm text-muted-foreground">Sample scores, for illustration.</figcaption>
          </figure>
          <div>
            <h2 className={H2}>Follow your child from your phone</h2>
            <dl className="mt-8 divide-y divide-border border-y border-border">
              {PORTAL.map(item => (
                <div key={item.title} className="grid gap-1 py-5 sm:grid-cols-[11rem_1fr] sm:gap-6">
                  <dt className="font-display text-xl font-semibold">{item.title}</dt>
                  <dd className="text-muted-foreground">{item.text}</dd>
                </div>
              ))}
            </dl>
            <Link
              href="/login"
              className="mt-8 inline-flex h-13 items-center gap-2 rounded-full bg-primary px-7 font-semibold text-primary-foreground transition-opacity hover:opacity-90"
            >
              Log in to the portal <ArrowRight className="size-5" />
            </Link>
          </div>
        </section>

        <section className="bg-ochre text-[oklch(0.285_0.085_17)]">
          <div className={`${WRAP} py-20 lg:py-24`}>
            <h2 className={`${H2} max-w-2xl`}>Apply without leaving home</h2>
            <ol className="mt-10 grid gap-8 md:grid-cols-3">
              {STEPS.map(step => (
                <li key={step.title} className="border-t-2 border-current pt-5">
                  <h3 className="font-display text-2xl font-bold">{step.title}</h3>
                  <p className="mt-2 max-w-xs">{step.text}</p>
                </li>
              ))}
            </ol>
            <div className="mt-10 flex flex-wrap items-center gap-x-8 gap-y-4">
              <Link
                href="/admissions"
                className="inline-flex h-13 items-center gap-2 rounded-full bg-[oklch(0.285_0.085_17)] px-7 font-semibold text-white transition-opacity hover:opacity-90"
              >
                Start an application <ArrowRight className="size-5" />
              </Link>
              <Link href="/admissions/retrieve" className="py-3 font-semibold underline underline-offset-4">
                Continue or reprint my form
              </Link>
            </div>
          </div>
        </section>

        <section id="contact" className={`${WRAP} grid gap-12 py-20 lg:grid-cols-2 lg:py-28`}>
          <div>
            <h2 className={H2}>Come and see the school</h2>
            <p className="mt-5 max-w-md text-lg text-muted-foreground">
              Visit the administrative office, or call the admissions office to arrange a tour.
            </p>
            <p className="mt-6 text-lg font-semibold">{ADDRESS}</p>
            <p className="text-muted-foreground">{HOURS}</p>
            <a
              href={MAP_URL} target="_blank" rel="noreferrer"
              className="mt-6 inline-flex h-13 items-center gap-2 rounded-full px-7 font-semibold ring-1 ring-foreground/30 transition-colors ring-inset hover:bg-muted"
            >
              <MapPin className="size-5" /> Open in Google Maps
            </a>
          </div>
          <div className="divide-y divide-border border-y border-border">
            {PHONES.map(phone => (
              <a
                key={phone} href={`tel:${phone}`}
                className="group flex items-center justify-between gap-4 py-5 font-display text-3xl font-semibold tabular-nums transition-colors hover:text-primary sm:text-4xl"
              >
                {phone}
                <Phone className="size-6 text-muted-foreground group-hover:text-primary" />
              </a>
            ))}
            <a href={`mailto:${EMAIL}`} className="block py-5 text-lg break-words transition-colors hover:text-primary">
              {EMAIL}
            </a>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
