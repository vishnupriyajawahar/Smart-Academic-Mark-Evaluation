import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  GraduationCap,
  Lock,
  Mail,
  ArrowRight,
  ShieldCheck,
  BarChart3,
  Calculator,
  Eye,
  EyeOff,
  User,
  Users,
  Lightbulb,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/components/ui/toast';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

const CAMPUS_PHOTO_PATH = '/assets/college-campus.jpg';
const DEFAULT_COLLEGE_NAME = 'Erode Arts and Science College';

export function LoginPage() {
  const { login, studentLogin, isAuthenticated, isStudent } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [portalMode, setPortalMode] = useState('staff'); // 'staff' | 'student'
  const [email, setEmail] = useState('');
  const [registerNumber, setRegisterNumber] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [collegeSubtitle, setCollegeSubtitle] = useState('Internal Assessment Portal');

  useEffect(() => {
    if (isAuthenticated) {
      navigate(isStudent ? '/student' : '/', { replace: true });
    }
  }, [isAuthenticated, isStudent, navigate]);

  useEffect(() => {
    api
      .get('/settings/public')
      .then((res) => {
        if (res.data?.collegeSubtitle) {
          setCollegeSubtitle(res.data.collegeSubtitle);
        }
      })
      .catch(() => {});
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (portalMode === 'student') {
        const user = await studentLogin(registerNumber.trim().toUpperCase(), password);
        toast.success(
          `Welcome, ${user.name}`,
          `Signed in to the Student Portal (${user.registerNumber}).`
        );
        navigate('/student', { replace: true });
      } else {
        const user = await login(email.trim(), password);
        toast.success(
          `Welcome back, ${user.name}`,
          `Signed in to CampusMarks as ${user.role === 'admin' ? 'Administrator' : 'Faculty Staff'}.`
        );
        navigate('/', { replace: true });
      }
    } catch (err) {
      setError(err.message || 'Invalid credentials. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = (demoEmail, demoPassword) => {
    setPortalMode('staff');
    setEmail(demoEmail);
    setPassword(demoPassword);
    setError('');
  };

  return (
    <div className="min-h-screen w-full flex flex-col lg:flex-row bg-[#F4F1FC]">
      {/* Left Section: Rich Purple-to-Violet Gradient with Integrated College Photograph */}
      <section className="relative w-full lg:w-[55%] xl:w-[57%] lg:min-h-screen flex flex-col justify-between p-6 sm:p-10 xl:p-12 overflow-hidden bg-gradient-to-br from-[#3730A3] via-[#5B21B6] to-[#8B5CF6]">
        {/* Soft decorative radial lavender glow accents */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -left-24 h-80 w-80 rounded-full bg-[#A78BFA]/30 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-1/3 right-[-60px] h-72 w-72 rounded-full bg-[#C4B5FD]/25 blur-3xl"
        />

        {/* Subtle flowing lavender wave along the bottom edge */}
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 w-full h-24 sm:h-28"
          viewBox="0 0 1000 120"
          preserveAspectRatio="none"
        >
          <path
            d="M0,78 C220,30 480,108 760,56 C890,32 960,48 1000,62 L1000,120 L0,120 Z"
            fill="#C4B5FD"
            fillOpacity="0.24"
          />
          <path
            d="M0,96 C260,58 540,118 820,74 C920,58 970,70 1000,82 L1000,120 L0,120 Z"
            fill="#EDE9FE"
            fillOpacity="0.28"
          />
        </svg>

        {/* Top: CampusMarks Branding */}
        <div className="relative z-10 flex items-center gap-3.5">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/18 backdrop-blur-sm border border-white/30 shadow-md">
            <GraduationCap className="h-7 w-7 text-white" />
          </div>
          <div>
            <p className="text-2xl sm:text-3xl font-extrabold tracking-tight leading-none text-white drop-shadow-sm">
              CampusMarks
            </p>
            <p className="text-xs sm:text-sm font-medium text-violet-100 mt-1 tracking-wide">
              Internal Assessment Portal
            </p>
          </div>
        </div>

        <div className="relative z-10 my-7 lg:my-6 space-y-6">
          <div className="h-px w-full max-w-md bg-white/25" />

          {/* College Name & Description */}
          <div className="space-y-2.5 max-w-xl">
            <h1 className="text-3xl sm:text-4xl xl:text-[42px] font-extrabold leading-[1.12] tracking-tight text-white drop-shadow-sm">
              {DEFAULT_COLLEGE_NAME.split(' College')[0]}{' '}
              <span className="text-[#E4DCFF]">College</span>
            </h1>
            <p className="text-sm sm:text-[15px] text-violet-50/95 leading-relaxed max-w-lg">
              Accurate internal mark calculation, best-two CIA evaluation, real-time staff
              marks entry, and instant PDF/Excel marksheets – built for modern college
              departments.
            </p>
          </div>

          {/* Balanced Grid: Feature Cards (left) + Blended Original College Photograph (right / lower-right) */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-end pt-1">
            <div className="xl:col-span-6 grid grid-cols-1 gap-3">
              {[
                {
                  icon: Calculator,
                  title: 'Configurable Calculation Engine',
                  desc: 'Automatic Best 2 of 3 CIA average, raw /120 scaled cleanly to /25.',
                },
                {
                  icon: ShieldCheck,
                  title: 'Role-Based Access & Audit Trail',
                  desc: 'Strict Admin and Staff permissions with full timestamped change logs.',
                },
                {
                  icon: BarChart3,
                  title: 'One-Click Excel & PDF Reports',
                  desc: 'Individual marksheets, subject reports, and consolidated class matrices.',
                },
              ].map((item) => (
                <div
                  key={item.title}
                  className="flex items-start gap-3 rounded-2xl bg-[#2E1065]/58 backdrop-blur-md border border-white/25 px-3.5 py-3 shadow-sm"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/18 border border-white/25 mt-0.5">
                    <item.icon className="h-4 w-4 text-white" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-white leading-snug">
                      {item.title}
                    </p>
                    <p className="text-xs text-violet-50/90 leading-relaxed mt-0.5">
                      {item.desc}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            {/* Integrated Original College Photograph with Soft Purple Edge Blend */}
            <div className="xl:col-span-6 flex justify-center xl:justify-end">
              <div className="relative w-full max-w-[360px] xl:max-w-none aspect-[16/10] sm:aspect-[4/3] rounded-2xl overflow-hidden border border-white/30 shadow-[0_18px_40px_-12px_rgba(30,10,75,0.55)] bg-[#4C1D95]/40">
                <img
                  src={CAMPUS_PHOTO_PATH}
                  alt={DEFAULT_COLLEGE_NAME}
                  className="h-full w-full object-cover object-[center_12%]"
                />
                {/* Soft purple gradient blend along left & bottom edges so it melts naturally into the background */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-[#4C1D95]/45 via-transparent to-[#7C3AED]/12"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-[#2E1065]/70 to-transparent"
                />
                <span className="absolute bottom-2.5 left-3 right-3 text-[11px] font-semibold tracking-wide text-white/95 drop-shadow-sm truncate">
                  Main Campus · Erode, Tamil Nadu
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Tagline — cleanly padded without clipping */}
        <div className="relative z-10 pt-2 pb-1">
          <p
            className="text-2xl sm:text-[26px] font-bold text-white drop-shadow-sm leading-snug"
            style={{ fontFamily: '"Dancing Script", cursive' }}
          >
            Empowering Education · Enriching Futures
          </p>
          <p className="sr-only">{collegeSubtitle}</p>
        </div>
      </section>

      {/* Right Section: Clean Light Lavender Background + Solid White Login Card */}
      <section className="flex-1 flex items-center justify-center bg-gradient-to-br from-[#F4F1FC] via-[#EFEAFE] to-[#F8F6FE] px-5 py-10 sm:px-8 sm:py-12 lg:px-10">
        <div className="w-full max-w-[430px]">
          <div className="rounded-3xl border border-[#DDD4F6] bg-white px-7 sm:px-9 py-8 sm:py-9 shadow-[0_18px_45px_-16px_rgba(91,33,182,0.18)]">
            {/* Clean Graduation-Cap Emblem */}
            <div className="flex flex-col items-center text-center mb-6">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#EDE9FE] border border-[#D8CEFA] mb-4">
                <GraduationCap className="h-8 w-8 text-[#5B21B6]" />
              </div>
              <h2 className="text-2xl font-extrabold tracking-tight text-[#1B1830]">
                Sign in to your account
              </h2>
              <p className="mt-1.5 text-xs sm:text-sm text-[#4E496B] leading-relaxed max-w-[300px]">
                {portalMode === 'student'
                  ? 'Sign in with your Register Number and password to view published results.'
                  : 'Use your institutional email and password to access the marks portal.'}
              </p>
            </div>

            {/* Separate Role Portal Switcher */}
            <div className="grid grid-cols-2 gap-1 rounded-xl bg-[#F0EBFE] border border-[#DDD4F6] p-1 mb-5">
              <button
                type="button"
                onClick={() => {
                  setPortalMode('staff');
                  setError('');
                }}
                className={`rounded-lg py-2 text-xs font-bold transition-all ${
                  portalMode === 'staff'
                    ? 'bg-white text-[#5B21B6] shadow-sm'
                    : 'text-[#4E496B] hover:text-[#1B1830]'
                }`}
              >
                Staff / Admin
              </button>
              <button
                type="button"
                onClick={() => {
                  setPortalMode('student');
                  setError('');
                }}
                className={`rounded-lg py-2 text-xs font-bold transition-all ${
                  portalMode === 'student'
                    ? 'bg-white text-[#5B21B6] shadow-sm'
                    : 'text-[#4E496B] hover:text-[#1B1830]'
                }`}
              >
                Student Portal
              </button>
            </div>

            {error && (
              <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700 text-center">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {portalMode === 'student' ? (
                <div className="space-y-1.5">
                  <Label htmlFor="regNo" className="text-xs font-bold text-[#1B1830]">
                    Register Number
                  </Label>
                  <div className="relative">
                    <User className="h-4 w-4 text-[#6D28D9] absolute left-3.5 top-3 pointer-events-none" />
                    <Input
                      id="regNo"
                      type="text"
                      required
                      value={registerNumber}
                      onChange={(e) => setRegisterNumber(e.target.value.toUpperCase())}
                      placeholder="e.g. 24CS001"
                      className="pl-10 h-11 rounded-xl bg-white border-[#CBBDF3] text-[#1B1830] placeholder:text-[#7B7599] font-mono uppercase focus-visible:border-[#5B21B6] focus-visible:ring-[#7C3AED]/25"
                      autoComplete="username"
                    />
                  </div>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <Label htmlFor="email" className="text-xs font-bold text-[#1B1830]">
                    Email Address / Admin ID
                  </Label>
                  <div className="relative">
                    <Mail className="h-4 w-4 text-[#6D28D9] absolute left-3.5 top-3 pointer-events-none" />
                    <Input
                      id="email"
                      type="text"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="Email address or Admin ID"
                      className="pl-10 h-11 rounded-xl bg-white border-[#CBBDF3] text-[#1B1830] placeholder:text-[#7B7599] focus-visible:border-[#5B21B6] focus-visible:ring-[#7C3AED]/25"
                      autoComplete="username"
                    />
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="password" className="text-xs font-bold text-[#1B1830]">
                  Password
                </Label>
                <div className="relative">
                  <Lock className="h-4 w-4 text-[#6D28D9] absolute left-3.5 top-3 pointer-events-none" />
                  <Input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="pl-10 pr-10 h-11 rounded-xl bg-white border-[#CBBDF3] text-[#1B1830] placeholder:text-[#7B7599] focus-visible:border-[#5B21B6] focus-visible:ring-[#7C3AED]/25"
                    autoComplete="current-password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3.5 top-3 text-[#5A5478] hover:text-[#5B21B6] transition-colors"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <Button
                type="submit"
                className="w-full h-11 rounded-xl bg-gradient-to-r from-[#5B21B6] to-[#7C3AED] hover:from-[#4C1D95] hover:to-[#6D28D9] text-white font-bold text-sm shadow-[0_8px_20px_-6px_rgba(91,33,182,0.45)] mt-1"
                disabled={submitting}
              >
                <span>{submitting ? 'Signing in...' : 'Sign In'}</span>
                {!submitting && <ArrowRight className="h-4 w-4" />}
              </Button>
            </form>

            {/* Clearly Visible Seeded Demo Accounts */}
            {portalMode === 'staff' ? (
              <div className="mt-6 pt-5 border-t border-[#E6DFFA] space-y-3">
                <p className="text-center text-[11px] font-bold uppercase tracking-wider text-[#3A3557]">
                  Seeded Demo Accounts
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => fillDemo('admin@college.edu', 'Admin@123')}
                    className="flex items-center gap-2.5 text-left rounded-xl border border-[#D4C8F8] bg-[#F5F2FE] px-3 py-2.5 hover:bg-[#ECE6FD] hover:border-[#B6A1F2] transition-colors"
                  >
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#5B21B6] text-white">
                      <User className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#1B1830] leading-tight">
                        Administrator
                      </p>
                      <p className="text-[11px] font-medium text-[#4E496B] truncate mt-0.5">
                        admin@college.edu
                      </p>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => fillDemo('priya.nair@college.edu', 'Staff@123')}
                    className="flex items-center gap-2.5 text-left rounded-xl border border-[#D4C8F8] bg-[#F5F2FE] px-3 py-2.5 hover:bg-[#ECE6FD] hover:border-[#B6A1F2] transition-colors"
                  >
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#6D28D9] text-white">
                      <Users className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#1B1830] leading-tight">
                        Faculty Staff
                      </p>
                      <p className="text-[11px] font-medium text-[#4E496B] truncate mt-0.5">
                        priya.nair@college.edu
                      </p>
                    </div>
                  </button>
                </div>
                <p className="flex items-start justify-center gap-1.5 text-[11px] text-[#4E496B] text-center leading-snug pt-0.5">
                  <Lightbulb className="h-3.5 w-3.5 text-amber-600 shrink-0 mt-0.5" />
                  <span>
                    Tip: Run{' '}
                    <code className="font-mono font-semibold bg-[#F0EBFE] text-[#4C1D95] px-1.5 py-0.5 rounded">
                      npm run seed
                    </code>{' '}
                    in the server directory to create these demo accounts in MongoDB.
                  </span>
                </p>
              </div>
            ) : (
              <div className="mt-6 pt-5 border-t border-[#E6DFFA] space-y-2 text-center">
                <p className="text-[11px] font-medium text-[#4E496B] leading-relaxed">
                  Password format:{' '}
                  <code className="font-mono font-semibold bg-[#F0EBFE] text-[#4C1D95] px-1.5 py-0.5 rounded">
                    Last 2 digits of Reg No + @EASC
                  </code>{' '}
                  (e.g., <code className="font-mono">24CS001</code> →{' '}
                  <code className="font-mono font-semibold">01@EASC</code>).
                </p>
              </div>
            )}
          </div>

          <p className="text-center text-xs font-medium text-[#4E496B] mt-4">
            {DEFAULT_COLLEGE_NAME} · CampusMarks
          </p>
        </div>
      </section>
    </div>
  );
}
