export function materialPlanText(subject:string,extra:readonly string[],given:readonly string[]):string {
  if (extra.length === 0) return ""
  const joinedExtra = extra.length === 1 ? extra[0] :
    extra.length === 2 ? `${extra[0]} and ${extra[1]}` :
    `${extra.slice(0, -1).join(", ")}, and ${extra[extra.length - 1]}`
  const prefix = subject === "You" ? "have" : "has"
  const forPart = given.length === 0 ? "" : ` for ${given.length === 1 ? given[0] : given.length === 2 ? `${given[0]} and ${given[1]}` : `${given.slice(0, -1).join(", ")}, and ${given[given.length - 1]}`}`
  return `${subject} ${prefix} extra material: ${joinedExtra}${forPart}.`
}
