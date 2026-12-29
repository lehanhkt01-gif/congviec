import NextAuth, { type DefaultSession } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Keycloak from "next-auth/providers/keycloak";
import bcrypt from "bcryptjs";
import { Role } from "@prisma/client";
import { prisma } from "../../prisma/client";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      role: Role;
      position: string;
      orgCode?: string;
      mustChangePassword?: boolean;
    } & DefaultSession["user"];
  }

  interface User {
    id: string;
    role: Role;
    position: string;
    orgCode?: string;
    mustChangePassword?: boolean;
  }
}

export { prisma };

const keycloakIssuer =
  process.env.AUTH_KEYCLOAK_ISSUER ?? "https://sso.easupso.com/realms/easup";

export const { handlers, auth, signIn, signOut } = NextAuth({
  trustHost: true,
  session: {
    strategy: "jwt",
    maxAge: 8 * 60 * 60, // 8 hours working shift
  },
  pages: {
    signIn: "/login",
  },
  providers: [
    Keycloak({
      clientId: process.env.AUTH_KEYCLOAK_ID ?? "",
      clientSecret: process.env.AUTH_KEYCLOAK_SECRET ?? "",
      issuer: keycloakIssuer,
    }),
    Credentials({
      id: "credentials",
      name: "Tài khoản nội bộ",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Mật khẩu", type: "password" },
      },
      async authorize(credentials) {
        const email =
          typeof credentials?.email === "string"
            ? credentials.email.trim().toLowerCase()
            : "";
        const password =
          typeof credentials?.password === "string" ? credentials.password : "";

        if (!email || !password) {
          return null;
        }

        const user = await prisma.user.findUnique({
          where: { email },
        });

        if (!user || !user.isActive || user.deletedAt || !user.passwordHash) {
          return null;
        }

        const isValid = await bcrypt.compare(password, user.passwordHash);
        if (!isValid) {
          return null;
        }

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
          position: user.position,
          orgCode: user.orgCode,
          mustChangePassword: user.mustChangePassword,
        };
      },
    }),
  ],
  callbacks: {
    async signIn({ user, account, profile }) {
      if (account?.provider === "keycloak") {
        const keycloakId = account.providerAccountId ?? profile?.sub;
        const email = (user.email ?? (profile?.email as string | undefined))
          ?.trim()
          .toLowerCase();

        if (!keycloakId || !email) {
          return false;
        }

        let dbUser = await prisma.user.findFirst({
          where: {
            OR: [{ keycloakId }, { email }],
          },
        });

        if (!dbUser) {
          // Zero-Trust default: unprovisioned OIDC accounts start as read-only GUEST.
          dbUser = await prisma.user.create({
            data: {
              email,
              name: user.name ?? email,
              position: "Khách (Chờ phân quyền)",
              role: Role.GUEST,
              keycloakId,
              isActive: true,
              mustChangePassword: false,
            },
          });
        } else {
          if (!dbUser.isActive || dbUser.deletedAt) {
            return false;
          }
          if (dbUser.keycloakId !== keycloakId) {
            dbUser = await prisma.user.update({
              where: { id: dbUser.id },
              data: { keycloakId },
            });
          }
        }

        user.id = dbUser.id;
        user.role = dbUser.role;
        user.position = dbUser.position;
        user.orgCode = dbUser.orgCode;
        user.mustChangePassword = dbUser.mustChangePassword;
        user.name = dbUser.name;
        user.email = dbUser.email;
      }

      return true;
    },
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = user.role;
        token.position = user.position;
        token.orgCode = user.orgCode;
        token.mustChangePassword = user.mustChangePassword;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string;
        session.user.role = token.role as Role;
        session.user.position = token.position as string;
        session.user.orgCode = token.orgCode as string | undefined;
        session.user.mustChangePassword = token.mustChangePassword as
          | boolean
          | undefined;
      }
      return session;
    },
  },
});
