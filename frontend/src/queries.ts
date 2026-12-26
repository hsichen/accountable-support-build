/** The data that several screens share. */
import { useQuery } from "@tanstack/react-query";
import { request, type Organization, type Person } from "./api";

export function useTeam() {
  return useQuery({ queryKey: ["team"], queryFn: () => request<Person[]>("/team") });
}

export function useOrganizations() {
  return useQuery({
    queryKey: ["organizations"],
    queryFn: () => request<Organization[]>("/organizations"),
  });
}
