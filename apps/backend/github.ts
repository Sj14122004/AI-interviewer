import axios from "axios";
import "dotenv/config";
import { breaker, retry } from "./breaker";

// A profile that doesn't exist (404) is the visitor's typo, not an outage.
const github = breaker("github", { label: "GitHub" });

export async function getGithubData(githubUrl: string) {
  const username = githubUrl
    .replace("https://github.com/", "")
    .replace("http://github.com/", "")
    .replace(/\/$/, "");

  // Public profiles load without a token too, only fewer per hour.
  const headers = process.env.GITHUB_TOKEN
    ? { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` }
    : {};

  const [profileRes, reposRes] = await github(() => retry(() => Promise.all([
    axios.get(
      `https://api.github.com/users/${encodeURIComponent(username)}`,
      { headers, timeout: 15_000 }
    ),
    axios.get(
      `https://api.github.com/users/${encodeURIComponent(username)}/repos`,
      { headers, timeout: 15_000 }
    ),
  ])));

  const profile = profileRes.data;
  const repos = reposRes.data;

  const languages = [
  ...new Set(
    repos
      .map((repo: any) => repo.language)
      .filter(Boolean)
  ),
] as string[];

  const projects = repos
    .filter((repo: any) => !repo.fork)
    .sort(
      (a: any, b: any) =>
        b.stargazers_count +
        b.forks_count -
        (a.stargazers_count + a.forks_count)
    )
    .slice(0, 10)
    .map((repo: any) => ({
      name: repo.name,
      description: repo.description,
      language: repo.language,
      stars: repo.stargazers_count,
      forks: repo.forks_count,
      url: repo.html_url,
    }));

  return {
    username: profile.login,
    name: profile.name,
    bio: profile.bio,
    avatar: profile.avatar_url,
    company: profile.company,
    location: profile.location,
    followers: profile.followers,
    following: profile.following,
    publicRepos: profile.public_repos,
    languages,
    projects,
  };
}