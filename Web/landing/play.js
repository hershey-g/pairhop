// SPDX-License-Identifier: GPL-3.0-only
// The playable pieces on the landing page. Nothing here connects to a device.
const calm = matchMedia("(prefers-reduced-motion: reduce)")
const wait = (ms) => new Promise((done) => setTimeout(done, calm.matches ? 0 : ms))

// Mouse only. Touch users tap instead, so dragging never blocks scrolling.
// `drop` returns true when it takes over the item's position.
function draggable(item, target, drop) {
  let start = null
  let moved = false
  item.addEventListener("pointerdown", (event) => {
    moved = false
    if (event.pointerType !== "mouse" || event.button !== 0) return
    start = { x: event.clientX, y: event.clientY }
    item.setPointerCapture(event.pointerId)
  })
  item.addEventListener("pointermove", (event) => {
    if (!start) return
    const x = event.clientX - start.x
    const y = event.clientY - start.y
    if (!moved && Math.hypot(x, y) < 6) return
    moved = true
    item.classList.add("dragging")
    item.style.transform = `translate(${x}px, ${y}px)`
  })
  const end = (event) => {
    if (!start) return
    start = null
    if (!moved) return
    const a = item.getBoundingClientRect()
    const b = target.getBoundingClientRect()
    const hit = a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top
    item.classList.remove("dragging")
    if (event.type === "pointercancel" || !hit || !drop()) item.style.transform = ""
  }
  item.addEventListener("pointerup", end)
  item.addEventListener("pointercancel", end)
  // The click that follows a drag isn't a click on the item.
  item.addEventListener("click", (event) => {
    if (!moved || event.detail === 0) return
    moved = false
    event.stopImmediatePropagation()
  }, true)
}

function setupHero() {
  const stage = document.getElementById("stage")
  const status = document.getElementById("stage-status")
  const arc = stage.querySelector(".hop-arc")
  const ball = stage.querySelector(".hop-ball")
  const phone = stage.querySelector(".phone")
  const view = stage.querySelector(".view")
  const windows = [...stage.querySelectorAll(".win")]
  const length = arc.getTotalLength()
  let frame = 0

  const land = (toPhone) => {
    if (calm.matches) return
    stage.querySelector(toPhone ? ".hop-right" : ".hop-left").animate(
      [{ transform: "scale(1)" }, { transform: "scale(1.3)" }, { transform: "scale(1)" }],
      { duration: 280, easing: "ease-out" },
    )
  }

  // A new hop replaces the one in the air.
  function hop(toPhone, arrive) {
    cancelAnimationFrame(frame)
    const finish = () => {
      stage.classList.remove("hopping")
      arc.style.strokeDashoffset = "0"
      land(toPhone)
      arrive()
    }
    if (calm.matches) return finish()
    let began = null
    const step = (now) => {
      began ??= now
      const t = Math.min((now - began) / 600, 1)
      const eased = t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2
      const point = arc.getPointAtLength(length * (toPhone ? eased : 1 - eased))
      ball.setAttribute("cx", point.x)
      ball.setAttribute("cy", point.y)
      arc.style.strokeDashoffset = String((toPhone ? 100 : -100) * (1 - eased))
      stage.classList.add("hopping")
      if (t < 1) frame = requestAnimationFrame(step)
      else finish()
    }
    frame = requestAnimationFrame(step)
  }

  function show(name) {
    view.className = `view v-${name}`
    view.querySelector("use").setAttribute("href", `#v-${name}`)
    for (const item of windows) item.classList.toggle("on", item.dataset.view === name)
    stage.classList.toggle("camera-on", name === "camera")
    status.textContent = name === "camera" ? "The Mac now shows the phone camera." : `The phone now shows the ${name} window.`
  }

  for (const item of windows) {
    const name = item.dataset.view
    item.addEventListener("click", () => hop(true, () => show(name)))
    draggable(item, phone, () => {
      hop(true, () => show(name))
      return false
    })
  }
  stage.querySelector(".cam").addEventListener("click", () => hop(false, () => show("camera")))

  windows[0].classList.add("on")
  hop(true, () => {})
}

function finishStep(piece, message) {
  const step = piece.closest("li")
  step.classList.add("done")
  step.querySelector("[role=status]").textContent = message
}

function setupInstall() {
  const piece = document.getElementById("play-install")
  const devices = [...piece.querySelectorAll("button")]
  for (const device of devices) {
    device.addEventListener("click", () => {
      device.classList.add("installed")
      if (devices.every((d) => d.classList.contains("installed"))) finishStep(piece, "Pairhop is on both devices.")
    })
  }
}

function setupScan() {
  const piece = document.getElementById("play-scan")
  const phone = piece.querySelector("button")
  const code = piece.querySelector(".code")
  let busy = false

  async function scan() {
    if (busy) return
    busy = true
    phone.classList.remove("scanned")
    phone.classList.add("moving")
    // offsetLeft ignores transforms, so this works from wherever it was dropped.
    const mac = code.offsetParent
    const x = mac.offsetLeft + code.offsetLeft + code.offsetWidth / 2 - phone.offsetLeft - phone.offsetWidth / 2
    const y = mac.offsetTop + code.offsetTop + code.offsetHeight / 2 - phone.offsetTop - phone.offsetHeight / 2
    phone.style.transform = `translate(${x}px, ${y}px)`
    await wait(420)
    phone.classList.add("scanning")
    await wait(620)
    phone.classList.remove("scanning")
    phone.classList.add("scanned")
    phone.style.transform = ""
    finishStep(piece, "Code scanned.")
    await wait(420)
    phone.classList.remove("moving")
    busy = false
  }

  phone.addEventListener("click", scan)
  draggable(phone, code, () => {
    if (busy) return false
    scan()
    return true
  })
}

function setupApprove() {
  const piece = document.getElementById("play-approve")
  const button = piece.querySelector("button")
  button.addEventListener("click", () => {
    button.textContent = "Paired"
    finishStep(piece, "The phone and the Mac are paired.")
  })
}

function setupRise() {
  if (calm.matches) return
  const seen = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue
      seen.unobserve(target)
      target.classList.add("in")
      // Hand transforms back to the card's own styles once it has settled.
      setTimeout(() => target.classList.remove("rise", "in"), 1200)
    }
  }, { rootMargin: "0px 0px -8% 0px" })
  for (const group of document.querySelectorAll(".steps, .cards, .checks, .soon")) {
    ;[...group.children].forEach((item, index) => {
      if (item.getBoundingClientRect().top < innerHeight) return
      item.classList.add("rise")
      item.style.transitionDelay = `${index * 80}ms`
      seen.observe(item)
    })
  }
}

setupHero()
setupInstall()
setupScan()
setupApprove()
setupRise()
