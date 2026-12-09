// cheia pt salvarea in browser
const STORAGE_KEY = "retetarul-meu-recipes";

const form = document.getElementById("recipeForm");
const list = document.getElementById("recipeList");
const emptyState = document.getElementById("emptyState");
const count = document.getElementById("recipeCount");

const search = document.getElementById("search");
const filter = document.getElementById("filter");
const sort = document.getElementById("sort");

const cancelEdit = document.getElementById("cancelEdit");

// incarcarea retetelor salvate
let recipes = loadRecipes();

function loadRecipes() {
    try {
        const saved = JSON.parse(
            localStorage.getItem(STORAGE_KEY)
        ) || [];

        return saved.map(recipe => ({
            ...recipe,
            servings: Number(recipe.servings) || 2
        }));
    } catch {
        return [];
    }}

function saveRecipes() {
    localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(recipes)
    );}

//afisare mesaje
function showToast(message) {
    const toast = document.getElementById("toast");

    toast.textContent = message;
    toast.classList.add("show");

    clearTimeout(showToast.timer);

    showToast.timer = setTimeout(() => {
        toast.classList.remove("show");
    }, 2400);
}

function resetForm() {
    form.reset();

    document.getElementById("recipeId").value = "";
    document.getElementById("servings").value = 2;

    document.getElementById("formTitle").textContent =
        "Adaugă o rețetă";

    document.getElementById("saveButton").textContent =
        "＋ Salvează rețeta";

    cancelEdit.classList.add("hidden");
}
//protejarea textului introdus de utilizator
function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    }[char]));
}
//tranformarea ingredentelor in date
function parseIngredients(text) {
    return text.split("\n").map(line => {
        const parts = line.split("|").map(part =>
            part.trim()
        );
        //daca are toate partile
        if (
            parts.length !== 3 ||
            !parts[0] ||
            !parts[1] ||
            !parts[2]
        ) {
            return {
                legacy: true,
                text: line.trim()
            };
        }
        const amount = Number(
            parts[1].replace(",", ".")
        );

        if (!Number.isFinite(amount) || amount < 0) {
            return {
                legacy: true,
                text: line.trim()
            };}

        return {
            name: parts[0],
            amount: amount,
            unit: parts[2],
            legacy: false
        };
    }).filter(item =>
        item.legacy ? item.text : item.name
    );}

function formatAmount(amount) {
    return Number(amount.toFixed(2)).toLocaleString(
        "ro-RO",
        { maximumFractionDigits: 2 });}

//calcularea automata a ingredientelor
function ingredientsHTML(recipe, portions) {
    const basePortions = Math.max(
        1, Number(recipe.servings) || 1 );
    const selectedPortions = Math.max(
        1, Number(portions) || basePortions );

    const ingredients = parseIngredients(
        recipe.ingredients );

    return `
        <ul class="ingredient-list">
            ${ingredients.map(item => {
                if (item.legacy) {
                    return `<li>${escapeHTML(item.text)}</li> `;}
                    
                // formula de recalculare a cantitatilor
                const scaledAmount =
                    item.amount * selectedPortions / basePortions;

                return `
                    <li>
                        <strong>
                            ${escapeHTML(item.name)}
                        </strong>
                        <span>
                            ${formatAmount(scaledAmount)}
                            ${escapeHTML(item.unit)}
                        </span>
                    </li>`;
            }).join("")}
        </ul> `;}

//adaugarea si salvarea unei retete
form.addEventListener("submit", event => {
    event.preventDefault();
    const id = document.getElementById("recipeId").value;

    const recipe = {
        id: id || (
            crypto.randomUUID
                ? crypto.randomUUID()
                : String(Date.now())
        ),

        name: document.getElementById("name").value.trim(),
        category: document.getElementById("category").value,
        time: document.getElementById("time").value,
        servings: Number(
            document.getElementById("servings").value
        ),
        ingredients: document.getElementById("ingredients").value.trim(),
        instructions: document.getElementById("instructions").value.trim()
    };

    //se verifica camourile obligatorii
    if (
        !recipe.name ||
        !recipe.category ||
        !recipe.ingredients ||
        !recipe.instructions ||
        recipe.servings < 1
    ) {
        showToast("Completează toate câmpurile obligatorii.");
        return;}

    //vedem daca adaugam sau editam o reteta
    if (id) {
        recipes = recipes.map(item =>
            item.id === id ? recipe : item
        );
        showToast("Rețeta a fost actualizată.");} 
    else {
        recipes.unshift(recipe);
        showToast("Rețeta a fost adăugată.");}

    //salvarea si actualizarea aplicatiei
    saveRecipes();
    resetForm();
    render();
});

//editarea retetei
function editRecipe(id) {
    const recipe = recipes.find(item =>
        item.id === id);
    if (!recipe) return;
    document.getElementById("recipeId").value = recipe.id;
    document.getElementById("name").value = recipe.name;
    document.getElementById("category").value = recipe.category;
    document.getElementById("time").value = recipe.time;
    document.getElementById("servings").value = recipe.servings || 2;
    document.getElementById("ingredients").value = recipe.ingredients;
    document.getElementById("instructions").value = recipe.instructions;

    document.getElementById("formTitle").textContent = "Editează rețeta";
    document.getElementById("saveButton").textContent = "Salvează modificările";
    cancelEdit.classList.remove("hidden");
    document.getElementById("name").focus();
    window.scrollTo({
        top: 0,
        behavior: "smooth"
    });}

//stergerea retetei
function deleteRecipe(id) {
    const recipe = recipes.find(item =>
        item.id === id);

    if (!recipe || !confirm(`Ștergi rețeta „${recipe.name}”?`))
    {return;}

    recipes = recipes.filter(item =>
        item.id !== id);

    saveRecipes();
    render();
    showToast("Rețeta a fost ștearsă.");}

//afisarea retetelor
function render() {
    const query = search.value
        .trim()
        .toLocaleLowerCase("ro");
    const category = filter.value;

    //cautarea si filtrarea 
    let visible = recipes.filter(recipe => {
        const matchesText =
            `${recipe.name} ${recipe.ingredients}`
                .toLocaleLowerCase("ro")
                .includes(query);

        return matchesText &&
            (!category || recipe.category === category);});

    //sortarea
    if (sort.value === "name") {
        visible.sort((a, b) =>
            a.name.localeCompare(b.name, "ro"));}

    if (sort.value === "time") {
        visible.sort((a, b) =>
            (Number(a.time) || Infinity) -
            (Number(b.time) || Infinity));}

    // cardurile pt fiecare reteta
    list.innerHTML = visible.map(recipe => `
        <article
            class="recipe-card"
            data-recipe-id="${escapeHTML(recipe.id)}"
        >
            <div class="card-top">
                <div>
                    <span class="tag">
                        ${escapeHTML(recipe.category)}
                    </span>
                    <h3>
                        ${escapeHTML(recipe.name)}
                    </h3>
                </div>
                <span class="time">
                    ${recipe.time
                        ? `◷ ${escapeHTML(recipe.time)} min`
                        : ""}
                </span>
            </div>
            //nr de portii
            <div class="portion-control">
                <label for="portions-${escapeHTML(recipe.id)}">
                    Porții dorite
                </label>

                <input
                    id="portions-${escapeHTML(recipe.id)}"
                    class="portion-input"
                    type="number"
                    min="1"
                    max="100"
                    value="${Number(recipe.servings) || 2}"
                    data-base-servings="${Number(recipe.servings) || 2}"
                >
            </div>
            //ingredientele calculate automat
            <h4>Ingrediente</h4>
            <div class="scaled-ingredients">
                ${ingredientsHTML(
                    recipe,
                    recipe.servings || 2
                )}
            </div>

            <h4>Mod de preparare</h4>
            <p>
                ${escapeHTML(recipe.instructions)}
            </p>

            //butoanele editare stergere
            <div class="card-actions">

                <button
                    class="edit"
                    data-action="edit"
                    data-id="${escapeHTML(recipe.id)}"
                >
                    Editează
                </button>

                <button
                    class="delete"
                    data-action="delete"
                    data-id="${escapeHTML(recipe.id)}"
                >
                    Șterge
                </button>
            </div>
        </article>
    `).join("");

    //actualizarea nr de retete
    emptyState.classList.toggle(
        "hidden",
        visible.length !== 0);
    count.textContent = recipes.length;}

//actiunile butoanelor din carduri
list.addEventListener("click", event => {

    const button = event.target.closest(
        "button[data-action]");

    if (!button) return;
    const { action, id } = button.dataset;
    if (action === "edit") { editRecipe(id);}

    if (action === "delete") {
        deleteRecipe(id);}});

//recalcularea automata a ingredientelor
list.addEventListener("input", event => {
    if (!event.target.matches(".portion-input")) {
        return;}
    const input = event.target;
    const card = input.closest(".recipe-card");
    const recipe = recipes.find(item =>
        item.id === card.dataset.recipeId);

    const portions = Math.min(
        100,
        Math.max(1, Number(input.value) || 1));
    const output = card.querySelector(
        ".scaled-ingredients");

    //actualizam doar cantitatile
    if (recipe) {
        output.innerHTML = ingredientsHTML(
            recipe, portions);}});

//actualizarea cautarii si a filtrelor
[search, filter, sort].forEach(element => {
    element.addEventListener("input", render);});

//anuleaza editarea
cancelEdit.addEventListener("click", resetForm);
//afisarea initiala a retetelor
render();