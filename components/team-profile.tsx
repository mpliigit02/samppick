"use client";

import Image from "next/image";
import { useState } from "react";
import { Award, CheckCircle2, Sparkles, Users } from "lucide-react";
import { teamMembers, type TeamMember } from "@/frontend/src/data/teamMembers";

function getInitials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || "")
    .join("");
}

function TeamAvatar({
  member,
  size,
  priority = false,
}: {
  member: TeamMember;
  size: "spotlight" | "card";
  priority?: boolean;
}) {
  const candidates = [
    member.photo,
    `/images/team/${member.nim}.jpg`,
    `/images/team/${member.nim}.jpeg`,
    `/images/team/${member.nim}.png`,
    `/images/team/${member.nim}.webp`,
  ].filter((v, i, arr) => arr.indexOf(v) === i);

  const [idx, setIdx] = useState(0);

  if (idx >= candidates.length) {
    return (
      <div className="team-avatar-fallback" aria-label={`Avatar ${member.name}`}>
        <span>{getInitials(member.name)}</span>
        <small>NIM {member.nim}</small>
      </div>
    );
  }

  const width = size === "spotlight" ? 220 : 68;
  const height = size === "spotlight" ? 275 : 68;

  return (
    <Image
      src={candidates[idx]}
      alt={`Foto ${member.name} (${member.nim})`}
      width={width}
      height={height}
      sizes={size === "spotlight" ? "(max-width: 760px) 140px, 220px" : "68px"}
      priority={priority}
      className="team-avatar-img"
      onError={() => setIdx((prev) => prev + 1)}
    />
  );
}

export function TeamProfile() {
  const [selectedNim, setSelectedNim] = useState<string>(teamMembers[0]?.nim || "");
  const activeMember =
    teamMembers.find((m) => m.nim === selectedNim) || teamMembers[0];

  return (
    <div className="team-section">
      {activeMember && (
        <section className="panel team-spotlight" aria-label="Sorotan anggota tim">
          <div className="team-spotlight-media">
            <TeamAvatar
              key={activeMember.nim}
              member={activeMember}
              size="spotlight"
              priority
            />
          </div>
          <div className="team-spotlight-body">
            <span className="eyebrow">
              <Sparkles size={13} /> PROFIL ANGGOTA TIM
            </span>
            <h2>{activeMember.name}</h2>
            <div className="team-meta-row">
              <span className="tag green">NIM {activeMember.nim}</span>
              <span className="tag">{activeMember.role}</span>
            </div>
            <p>{activeMember.contribution}</p>
            <div className="team-highlights">
              {activeMember.highlights.map((item) => (
                <span key={item} className="team-highlight-chip">
                  <CheckCircle2 size={13} /> {item}
                </span>
              ))}
            </div>
          </div>
        </section>
      )}

      <div className="team-grid" role="list" aria-label="Daftar anggota tim SampPick">
        {teamMembers.map((member, index) => {
          const isSelected = member.nim === activeMember?.nim;
          return (
            <button
              key={member.nim}
              type="button"
              role="listitem"
              aria-pressed={isSelected}
              style={{ animationDelay: `${index * 45}ms` }}
              className={"panel team-card " + (isSelected ? "selected" : "")}
              onClick={() => setSelectedNim(member.nim)}
            >
              <div className="team-card-top">
                <div className="team-card-avatar">
                  <TeamAvatar key={member.nim} member={member} size="card" />
                </div>
                <span className="tag">{member.nim}</span>
              </div>
              <h3>{member.name}</h3>
              <span className="team-card-role">
                <Award size={13} /> {member.role}
              </span>
              <p>{member.contribution}</p>
              <span className="team-card-hint">
                <Users size={13} /> {isSelected ? "Sedang ditampilkan" : "Klik untuk sorot"}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
