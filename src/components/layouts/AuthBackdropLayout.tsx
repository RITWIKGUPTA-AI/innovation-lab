import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, useMotionValue, useSpring, useReducedMotion } from 'motion/react';
import { Eye, EyeOff, FlaskConical } from 'lucide-react';
import { BrandMark } from '../common/BrandMark';
import { AUTH_BG_IMAGE } from '../../lib/labConfig';

interface AuthBackdropLayoutProps {
  activeRoute: 'login' | 'register' | 'admin';
  topAction?: { label: string; to: string; variant?: 'primary' | 'secondary' };
  showNav?: boolean;
  leftContent: React.ReactNode;
  children: React.ReactNode;
}

const FLOATING_NODES = [
  { id: 'n1', left: '14%', top: '22%', size: 'w-1.5 h-1.5', color: 'bg-teal-300/45', duration: 9, delay: 0 },
  { id: 'n2', left: '38%', top: '16%', size: 'w-1 h-1', color: 'bg-white/40', duration: 11, delay: 1.5 },
  { id: 'n3', left: '52%', top: '68%', size: 'w-1.5 h-1.5', color: 'bg-rose-300/40', duration: 10, delay: 0.8 },
  { id: 'n4', left: '26%', top: '76%', size: 'w-1 h-1', color: 'bg-teal-200/45', duration: 12, delay: 2.2 },
  { id: 'n5', left: '62%', top: '28%', size: 'w-1 h-1', color: 'bg-white/35', duration: 8, delay: 3 },
];

export const AuthBackdropLayout: React.FC<AuthBackdropLayoutProps> = ({
  activeRoute,
  topAction,
  showNav = false,
  leftContent,
  children,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const [imgFailed, setImgFailed] = useState(false);
  const [previewPhoto, setPreviewPhoto] = useState(false);

  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);
  const smoothX = useSpring(mouseX, { stiffness: 42, damping: 20, mass: 0.9 });
  const smoothY = useSpring(mouseY, { stiffness: 42, damping: 20, mass: 0.9 });

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (prefersReducedMotion || e.pointerType !== 'mouse') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    mouseX.set(-nx * 24);
    mouseY.set(-ny * 16);
  };

  const handlePointerLeave = () => {
    mouseX.set(0);
    mouseY.set(0);
  };

  return (
    <div
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className="relative min-h-screen w-full overflow-x-hidden bg-[#091426] flex flex-col"
    >
      {/* Full-Screen Animated Background Photo Layer */}
      <div className="fixed inset-0 z-0 overflow-hidden pointer-events-none select-none">
        {!imgFailed ? (
          <motion.div
            style={prefersReducedMotion ? undefined : { x: smoothX, y: smoothY }}
            className="absolute -inset-6"
          >
            <img
              src={AUTH_BG_IMAGE}
              alt="Innovation Lab at Vedam, Gurugram featuring Drone Dock, Robo Station, and AI Zone"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover object-[50%_38%] animate-auth-kenburns"
            />
          </motion.div>
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-[#091426] via-[#0F2A36] to-[#1E1E28] flex items-center justify-center">
            <FlaskConical className="w-20 h-20 text-white/15" />
          </div>
        )}

        {/* Color-Harmonized Ambient Glows (drawn from Teal infinity lamp + Coral Robo Station wall) */}
        <div
          className={`absolute -top-28 -left-24 w-[38rem] h-[38rem] rounded-full bg-teal-500/25 blur-3xl animate-auth-drift transition-opacity duration-500 ${
            previewPhoto ? 'opacity-10' : 'opacity-100'
          }`}
          aria-hidden="true"
        />
        <div
          className={`absolute bottom-[-10rem] left-[28%] w-[32rem] h-[32rem] rounded-full bg-[#E1524B]/20 blur-3xl animate-auth-drift-reverse transition-opacity duration-500 ${
            previewPhoto ? 'opacity-10' : 'opacity-100'
          }`}
          aria-hidden="true"
        />

        {/* Subtle Architectural Diagonal Light Sweep */}
        <div
          className="absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-white/25 to-transparent animate-auth-sweep"
          aria-hidden="true"
        />

        {/* Gentle Floating Ambient Depth Motes */}
        {!prefersReducedMotion &&
          !previewPhoto &&
          FLOATING_NODES.map((node) => (
            <motion.span
              key={node.id}
              aria-hidden="true"
              style={{ left: node.left, top: node.top }}
              className={`absolute rounded-full ${node.size} ${node.color}`}
              animate={{
                y: [0, -18, 6, 0],
                x: [0, 8, -6, 0],
                opacity: [0.25, 0.7, 0.35, 0.25],
              }}
              transition={{
                duration: node.duration,
                delay: node.delay,
                repeat: Infinity,
                ease: 'easeInOut',
              }}
            />
          ))}

        {/* Subtle Architectural Hairline Grid */}
        <div
          aria-hidden="true"
          className={`absolute inset-0 transition-opacity duration-500 ${
            previewPhoto ? 'opacity-0' : 'opacity-[0.06]'
          }`}
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(255,255,255,0.6) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.6) 1px, transparent 1px)',
            backgroundSize: '72px 72px',
          }}
        />

        {/* Measured Contrast Scrim for WCAG AA Legibility */}
        <div
          aria-hidden="true"
          className={`absolute inset-0 transition-opacity duration-500 ${
            previewPhoto
              ? 'bg-gradient-to-t from-[#091426]/65 via-transparent to-[#091426]/45'
              : 'bg-gradient-to-r from-[#091426]/86 via-[#091426]/62 to-[#091426]/82'
          }`}
        />
        <div
          aria-hidden="true"
          className={`absolute inset-0 transition-opacity duration-500 ${
            previewPhoto
              ? 'opacity-20'
              : 'bg-gradient-to-t from-[#091426]/92 via-[#091426]/20 to-[#091426]/72'
          }`}
        />
      </div>

      {/* Top Navigation Bar */}
      <header className="relative z-20 bg-[#091426]/55 backdrop-blur-md border-b border-white/15 sticky top-0">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-6">
          <Link to={showNav ? '/student/dashboard' : '/login'} className="shrink-0">
            <BrandMark tone="light" />
          </Link>

          {showNav ? (
            <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-200">
              <Link
                to="/student/dashboard"
                className="py-1 transition-colors whitespace-nowrap shrink-0 hover:text-white hover:underline underline-offset-8 decoration-white/40"
              >
                Check-In Desk
              </Link>
              <Link
                to="/register"
                className={`py-1 transition-colors whitespace-nowrap shrink-0 ${
                  activeRoute === 'register'
                    ? 'text-white font-semibold underline underline-offset-8 decoration-2 decoration-teal-400'
                    : 'hover:text-white hover:underline underline-offset-8 decoration-white/40'
                }`}
              >
                Register Student
              </Link>
              <Link
                to="/incharge/schedule"
                className="py-1 transition-colors whitespace-nowrap shrink-0 hover:text-white hover:underline underline-offset-8 decoration-white/40"
              >
                Daily Sheet
              </Link>
              <Link
                to="/admin/students"
                className="py-1 transition-colors whitespace-nowrap shrink-0 hover:text-white hover:underline underline-offset-8 decoration-white/40"
              >
                Students List
              </Link>
            </nav>
          ) : (
            <nav
              aria-label="Portal access"
              className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-200"
            >
              <Link
                to="/login"
                className={`py-1 transition-colors whitespace-nowrap shrink-0 ${
                  activeRoute === 'login'
                    ? 'text-white font-semibold underline underline-offset-8 decoration-2 decoration-teal-400'
                    : 'hover:text-white hover:underline underline-offset-8 decoration-white/40'
                }`}
              >
                Student Login
              </Link>
              <Link
                to="/register"
                className={`py-1 transition-colors whitespace-nowrap shrink-0 ${
                  activeRoute === 'register'
                    ? 'text-white font-semibold underline underline-offset-8 decoration-2 decoration-teal-400'
                    : 'hover:text-white hover:underline underline-offset-8 decoration-white/40'
                }`}
              >
                Student Registration
              </Link>
              <Link
                to="/admin/login"
                className={`py-1 transition-colors whitespace-nowrap shrink-0 ${
                  activeRoute === 'admin'
                    ? 'text-white font-semibold underline underline-offset-8 decoration-2 decoration-teal-400'
                    : 'hover:text-white hover:underline underline-offset-8 decoration-white/40'
                }`}
              >
                Staff &amp; Admin
              </Link>
            </nav>
          )}

          <div className="flex items-center shrink-0">
            {topAction && (
              <Link
                to={topAction.to}
                className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  topAction.variant === 'secondary'
                    ? 'border border-white/30 bg-white/10 hover:bg-white/20 text-white'
                    : 'bg-teal-500 hover:bg-teal-400 text-[#091426]'
                }`}
              >
                {topAction.label}
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* Main Responsive Split Viewport over Animated Lab Photo */}
      <main className="relative z-10 flex-1 max-w-7xl w-full mx-auto px-4 sm:px-8 py-6 sm:py-10 flex items-center">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 w-full items-center">
          {/* Left Hero Column directly over the animated lab facility backdrop */}
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
            animate={{
              opacity: previewPhoto ? 0.18 : 1,
              y: 0,
            }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6 xl:col-span-7 text-white flex flex-col justify-between space-y-6 order-2 lg:order-1"
          >
            {leftContent}
          </motion.div>

          {/* Right Elevated Authentication Card */}
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 22, scale: 0.985 }}
            animate={{
              opacity: previewPhoto ? 0.14 : 1,
              y: 0,
              scale: previewPhoto ? 0.98 : 1,
            }}
            transition={{ duration: 0.45, delay: 0.06, ease: [0.16, 1, 0.3, 1] }}
            className={`lg:col-span-6 xl:col-span-5 order-1 lg:order-2 transition-[filter] duration-300 ${
              previewPhoto ? 'pointer-events-none' : ''
            }`}
          >
            {children}
          </motion.div>
        </div>
      </main>

      {/* Quiet Bottom Footer with Lab Photo Preview Toggle */}
      <footer className="relative z-20 max-w-7xl w-full mx-auto px-4 sm:px-8 pb-5 pt-2 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-300/90">
        <p className="whitespace-nowrap">
          Innovation Lab · Vedam, Gurugram · Attendance &amp; Check-In Management
        </p>
        <button
          type="button"
          onClick={() => setPreviewPhoto((prev) => !prev)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#091426]/65 hover:bg-[#091426]/85 border border-white/20 text-white text-xs font-medium backdrop-blur-md transition-colors whitespace-nowrap shrink-0"
        >
          {previewPhoto ? (
            <>
              <EyeOff className="w-3.5 h-3.5 text-teal-300" />
              <span>Return to Form</span>
            </>
          ) : (
            <>
              <Eye className="w-3.5 h-3.5 text-teal-300" />
              <span>View Lab Photo</span>
            </>
          )}
        </button>
      </footer>
    </div>
  );
};
