# Racket CS 9.4 + the DOM shim in one WASM module, without Qt (docs/2026-12-30_prompt.md). Derived from qt-shim/wasm/CMakeLists.txt;
# the Racket inputs come from the fork's build tree, the shim_* contract from qt-shim/src/shim.cpp.
#
#   source ~/emsdk-5.0.5/emsdk_env.sh        # the version the Racket objects in .work/racket were built with
#   racket web-shim/tools/make-image.rkt --out web-shim/build/image-94-em5-pruefung/tree pruefung      # profile of web-shim/packages.rktd: pruefung or lehre
#   emcmake cmake -S web-shim -B web-shim/build/dom-94-em5-pruefung -G Ninja -DCMAKE_BUILD_TYPE=Release -DIMAGE_TREE=$PWD/web-shim/build/image-94-em5-pruefung/tree
#   cmake --build web-shim/build/dom-94-em5-pruefung
# The image tree and the fork's .work/racket must have the same Racket version. Do not rebuild build/dom, build/dom-fix (9.3) and build/dom-94* without em5 (4.0.7) (HACKING §87).
cmake_minimum_required(VERSION 3.21)
project(racket_dom LANGUAGES C CXX)
set(CMAKE_CXX_STANDARD 17)

get_filename_component(TOP "${CMAKE_CURRENT_LIST_DIR}/.." ABSOLUTE)
set(FORK "${TOP}/third_party/racket-wasm-backend" CACHE PATH "racket-wasm-backend checkout with a finished build under .work/")
set(IMAGE_TREE "${CMAKE_CURRENT_LIST_DIR}/build/image-94-em5-pruefung/tree" CACHE PATH "Racket file tree of one profile, from tools/make-image.rkt")
set(RS "${FORK}/.work/racket/racket/src")
set(RC "${RS}/build/cs/c")
foreach(f "${RC}/boot.o" "${RC}/wasm-deps/.wasm-deps-linkflags.txt" "${IMAGE_TREE}/profile.json")
  if(NOT EXISTS "${f}")
    message(FATAL_ERROR "Missing ${f} (see the header of this file and docs/HACKING.md §85.4)")
  endif()
endforeach()
# The compiled chunks in the boot files belong to the C code of the same build: a tree from another build crashes or misbehaves.
set_property(DIRECTORY APPEND PROPERTY CMAKE_CONFIGURE_DEPENDS "${RC}/racket-pbchunk.boot" "${IMAGE_TREE}/racket.boot")   # check again when one of them changes
execute_process(COMMAND ${CMAKE_COMMAND} -E compare_files "${RC}/racket-pbchunk.boot" "${IMAGE_TREE}/racket.boot" RESULT_VARIABLE BOOT_DIFFERS OUTPUT_QUIET ERROR_QUIET)
if(BOOT_DIFFERS)
  message(FATAL_ERROR "${IMAGE_TREE} comes from another Racket build than ${RC}: run tools/make-image.rkt again")
endif()

add_compile_options(-pthread)
add_link_options(-pthread)

# --- generated code: stubs for unimplemented shim_* functions, thread proxies, Chez symbol table ---------------------------
set(SHIM_CPP "${TOP}/qt-shim/src/shim.cpp")
set(DOM_CPP "${CMAKE_CURRENT_LIST_DIR}/src/dom_shim.cpp")
set(GEN_PROXIES "${TOP}/qt-shim/wasm/tools/gen-proxies.py")
set(GEN_STUBS "${CMAKE_CURRENT_LIST_DIR}/tools/gen-stubs.py")
set(GEN "${CMAKE_CURRENT_BINARY_DIR}/gen")
find_program(PYTHON3 python3 REQUIRED NO_CMAKE_FIND_ROOT_PATH)
add_custom_command(
  OUTPUT "${GEN}/shim_wasm_proxy.cpp" "${GEN}/wasm_shim.inc" "${GEN}/rqt_wasm_extras.inc"
  COMMAND "${PYTHON3}" -I "${GEN_PROXIES}" "${SHIM_CPP}" "${RS}/cs/c/wasm_extras.inc" "${GEN}"
  DEPENDS "${SHIM_CPP}" "${GEN_PROXIES}" "${RS}/cs/c/wasm_extras.inc")
add_custom_command(
  OUTPUT "${GEN}/shim_stubs.cpp" "${GEN}/shim_types.h"
  COMMAND "${PYTHON3}" -I "${GEN_STUBS}" "${SHIM_CPP}" "${DOM_CPP}" "${GEN}"
  DEPENDS "${SHIM_CPP}" "${DOM_CPP}" "${GEN_STUBS}")
set_source_files_properties("${DOM_CPP}" PROPERTIES OBJECT_DEPENDS "${GEN}/shim_types.h")

# --- Racket entry point and boot.c, compiled as in qt-shim/wasm ------------------------------------------------------------
set(MAIN_EM_C "${RS}/cs/c/main_em.c")
set_source_files_properties("${MAIN_EM_C}" PROPERTIES
  COMPILE_DEFINITIONS "main=racket_em_main;PORTABLE_BYTECODE"
  INCLUDE_DIRECTORIES "${RC}/ChezScheme/tpb32l/boot/tpb32l;${RC}/ChezScheme/tpb32l/c;${RS}/ChezScheme/c"
  COMPILE_OPTIONS "-sUSE_ZLIB=1")
set(BOOT_C "${RS}/cs/c/boot.c")
set_source_files_properties("${BOOT_C}" PROPERTIES
  COMPILE_DEFINITIONS "PBCHUNK_REGISTER;RACKET_EXTRA_FOREIGN_INC=\"rqt_wasm_extras.inc\""
  INCLUDE_DIRECTORIES "${GEN};${RS}/cs/c;${RC}/wasm-deps;${RC}/ChezScheme/tpb32l/boot/tpb32l;${RS}/rktio;${RC}/rktio"
  OBJECT_DEPENDS "${GEN}/rqt_wasm_extras.inc;${GEN}/wasm_shim.inc")

file(GLOB RACKET_O "${RC}/*.o")
list(FILTER RACKET_O EXCLUDE REGEX "/(main_em|wasm_shell_io|boot)\\.o$")
set_source_files_properties(${RACKET_O} PROPERTIES EXTERNAL_OBJECT TRUE GENERATED TRUE)
file(STRINGS "${RC}/wasm-deps/.wasm-deps-linkflags.txt" DEP_TOKENS)

add_executable(racket_dom src/main.cpp "${DOM_CPP}" "${GEN}/shim_stubs.cpp" "${GEN}/shim_wasm_proxy.cpp"
  "${MAIN_EM_C}" "${BOOT_C}" ${RACKET_O})
target_include_directories(racket_dom PRIVATE "${GEN}")
# The dependency flags are "-L <dir>" pairs and "-l<lib>" in final link order.
string(REPLACE ";" " " DEP_LINE "${DEP_TOKENS}")
target_link_libraries(racket_dom PRIVATE
  "${RC}/ChezScheme/tpb32l/boot/tpb32l/libkernel.a" "${RC}/ChezScheme/tpb32l/lz4/lib/liblz4.a" "${RC}/rktio/librktio.a"
  "${DEP_LINE}")
target_link_options(racket_dom PRIVATE
  -lembind -sFETCH -sUSE_ZLIB=1 -sALLOW_TABLE_GROWTH=1 -sALLOW_MEMORY_GROWTH=1 -sMAXIMUM_MEMORY=4GB -sINITIAL_MEMORY=256MB
  -sSTACK_SIZE=5MB -sPTHREAD_POOL_SIZE=6 -sFORCE_FILESYSTEM=1 -sEXIT_RUNTIME=0
  "-sEXPORTED_RUNTIME_METHODS=FS,FS_createPath,FS_createDataFile,FS_createPreloadedFile,FS_unlink,addRunDependency,removeRunDependency,getValue,setValue,UTF8ToString,stringToUTF8,addFunction,removeFunction,HEAPU8,HEAP32"
  "-sDEFAULT_LIBRARY_FUNCS_TO_INCLUDE=$stringToNewUTF8"
  "-sEXPORTED_FUNCTIONS=_main,_malloc,_free,_setThrew,_memcpy,_memset")

# --- the Racket file tree as a separate package: relinking the module does not repack 170 MB --------------------------------
get_filename_component(EMSCRIPTEN_DIR "${CMAKE_C_COMPILER}" DIRECTORY)
add_custom_command(
  OUTPUT "${CMAKE_CURRENT_BINARY_DIR}/payload.js" "${CMAKE_CURRENT_BINARY_DIR}/payload.data"
  COMMAND "${PYTHON3}" "${EMSCRIPTEN_DIR}/tools/file_packager.py" payload.data
          --preload "${IMAGE_TREE}@/" --exclude "${IMAGE_TREE}/app/*" --js-output=payload.js --no-node
  WORKING_DIRECTORY "${CMAKE_CURRENT_BINARY_DIR}"
  DEPENDS "${IMAGE_TREE}/profile.json")   # written last by make-image.rkt
add_custom_target(payload ALL DEPENDS "${CMAKE_CURRENT_BINARY_DIR}/payload.js")

# --- page and test programs -------------------------------------------------------------------------------------------------
file(GLOB PROGS CONFIGURE_DEPENDS "${TOP}/qt-shim/wasm/test/*.rkt" "${CMAKE_CURRENT_LIST_DIR}/test/*.rkt")
add_custom_target(page ALL
  COMMAND ${CMAKE_COMMAND} -E make_directory "${CMAKE_CURRENT_BINARY_DIR}/prog"
  COMMAND ${CMAKE_COMMAND} -E copy_if_different ${PROGS} "${CMAKE_CURRENT_BINARY_DIR}/prog"
  COMMAND ${CMAKE_COMMAND} -E copy_if_different
          "${CMAKE_CURRENT_LIST_DIR}/src/index.html" "${CMAKE_CURRENT_LIST_DIR}/src/dom-keys.js" "${CMAKE_CURRENT_LIST_DIR}/src/dom-menus.js" "${CMAKE_CURRENT_LIST_DIR}/src/dom-controls.js" "${CMAKE_CURRENT_LIST_DIR}/src/dom-lists.js" "${CMAKE_CURRENT_LIST_DIR}/src/dom-listbox.js" "${CMAKE_CURRENT_LIST_DIR}/src/dom-files.js" "${CMAKE_CURRENT_LIST_DIR}/src/dom-print.js" "${CMAKE_CURRENT_LIST_DIR}/src/dom-shim.js" "${CMAKE_CURRENT_LIST_DIR}/src/dom-shim.css"
          "${IMAGE_TREE}/share/fonts/DejaVuSans.ttf" "${CMAKE_CURRENT_BINARY_DIR}")
