
const inspectionAreas = [
    {
        title: "1. Pendulum Physics",
        description: "Requires inspection of gravity, angular movement, momentum and swing calculations."
    },
    {
        title: "2. Player Controls",
        description: "Requires inspection of keyboard, mouse and touch controls."
    },
    {
        title: "3. Platform Movement",
        description: "Requires inspection of pivot connection, platform position and rotation."
    },
    {
        title: "4. Collision Detection",
        description: "Requires inspection of obstacle collisions, rescue detection and overlapping."
    },
    {
        title: "5. Level Structure",
        description: "Requires inspection of level count, progression, obstacles and rescue objectives."
    },
    {
        title: "6. Score and Timer",
        description: "Requires inspection of scoring, countdown, rewards and penalties."
    },
    {
        title: "7. Win and Lose Conditions",
        description: "Requires inspection of rescue completion, failure, restart and next-level logic."
    }
];

document.getElementById("inspectBtn").addEventListener("click", function () {

    const report = document.getElementById("report");
    const content = document.getElementById("reportContent");

    content.innerHTML = "";

    inspectionAreas.forEach(area => {

        const item = document.createElement("div");
        item.className = "report-item";

        const heading = document.createElement("h3");
        heading.textContent = area.title;

        const description = document.createElement("p");
        description.textContent = area.description;

        item.appendChild(heading);
        item.appendChild(description);

        content.appendChild(item);
    });

    const note = document.createElement("p");
    note.textContent =
        "Status: Inspection checklist generated. Actual project code has not yet been inspected.";

    content.appendChild(note);

    report.style.display = "block";
    report.scrollIntoView({ behavior: "smooth" });
});
