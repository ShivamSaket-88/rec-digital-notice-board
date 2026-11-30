import React from 'react';
import { MapPin, Mail, Phone, ExternalLink } from 'lucide-react';
import { RecRewaLogo } from '../common/RecRewaLogo';

interface FooterProps {
  onOpenDocs?: () => void;
}

export const Footer: React.FC<FooterProps> = ({ onOpenDocs }) => {
  return (
    <footer className="bg-slate-950 text-slate-400 text-xs border-t-2 border-red-700 mt-16 print:hidden">
      <div className="max-w-5xl mx-auto px-4 py-10 space-y-8">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {/* Col 1: College Summary */}
          <div className="space-y-3">
            <div className="flex items-center space-x-3">
              <RecRewaLogo size={46} className="drop-shadow-sm shrink-0" />
              <div>
                <h4 className="text-white font-bold text-sm uppercase tracking-wide">
                  Rewa Engineering College
                </h4>
                <div className="text-[11px] text-amber-300 font-medium">
                  Estd. 1964 • Rewa (M.P.)
                </div>
              </div>
            </div>
            <p className="text-slate-400 leading-relaxed text-[11px]">
              Formerly Government Engineering College (GEC Rewa). Established in 1964. Autonomous institution under the Department of Technical Education, Government of Madhya Pradesh.
            </p>
            <div className="text-[11px] text-slate-300">
              Principal: <strong>Prof. (Dr.) Rajendra Prasad Tiwari</strong>
            </div>
          </div>

          {/* Col 2: Affiliation & Approval */}
          <div className="space-y-2">
            <h4 className="text-white font-bold text-sm uppercase tracking-wide">
              Affiliation & Approvals
            </h4>
            <ul className="space-y-1.5 text-slate-400 text-[11px]">
              <li>• Affiliated to Rajiv Gandhi Proudyogiki Vishwavidyalaya (RGPV), Bhopal</li>
              <li>• Approved by AICTE, New Delhi</li>
              <li>• RGPV Examination Centre Code: 0301</li>
              <li>• 5 Engineering Branches: CSE, EC, EE, CE, ME</li>
            </ul>
          </div>

          {/* Col 3: Official Contact */}
          <div className="space-y-2">
            <h4 className="text-white font-bold text-sm uppercase tracking-wide">
              Official Contact
            </h4>
            <div className="space-y-2 text-[11px] text-slate-400">
              <div className="flex items-start space-x-2">
                <MapPin className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                <span>University Road, Anantpur, Rewa, Madhya Pradesh – 486002</span>
              </div>
              <div className="flex items-center space-x-2">
                <Mail className="w-4 h-4 text-amber-400 shrink-0" />
                <a href="mailto:principalrecrewa@rediffmail.com" className="hover:text-white transition">
                  principalrecrewa@rediffmail.com
                </a>
              </div>
              <div className="flex items-center space-x-2">
                <Phone className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>07662-292478</span>
              </div>
              <div className="flex items-center space-x-2 pt-1">
                <ExternalLink className="w-4 h-4 text-blue-400 shrink-0" />
                <a
                  href="https://recrewa.ac.in/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-blue-400 hover:text-blue-300 underline"
                >
                  Official Portal: recrewa.ac.in
                </a>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom bar */}
        <div className="pt-6 border-t border-slate-800 text-center text-[11px] text-slate-400">
          © 2026 Rewa Engineering College, Rewa (M.P.). All rights reserved.
        </div>
      </div>
    </footer>
  );
};
